#!/usr/bin/env python3
"""
NOLAK Frontend QA Audit (UI/UX, Endorsed Brand, WCAG 2.1, Typography, Zero-Upload Network, Exports)

Strict read-only audit against the built app served by `PORT=4173 node server.mjs`.
Exits with code 0 when no FAIL checks occur, code 1 otherwise.
"""

from __future__ import annotations

import json
import os
import re
import signal
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

APP_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = APP_DIR / "public"
DIST_DIR = APP_DIR / "dist"
PORT = int(os.environ.get("QA_PORT", "4173"))
BASE_URL = f"http://localhost:{PORT}"
SCREENSHOT_DIR = Path(
    os.environ.get(
        "QA_SCREENSHOT_DIR",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
        "e123b647-f944-44c5-a54a-6630ca8371fb/scratch/qa-screenshots",
    )
)
DOWNLOAD_TMP_DIR = SCREENSHOT_DIR / "_downloads"
REPORT_JSON_PATH = SCREENSHOT_DIR / "qa_audit_results.json"

LEGAL_ENTITY = "Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc"
ENDORSED_LABEL = "by Nông Lạc"
LEGAL_DOMAIN = "nonglac.vn"

EXPECTED_LOGO_PATHS = [
    "M4 4 H10 V17 L18 4 H24 V28 H18 V15 L10 28 H4 Z",
    "M21 16 L28 6 H22.5 L17.5 13.5 Z",
    "M21 16 L28 26 H22.5 L17.5 18.5 Z",
]

BANNED_MICROCOPY = [
    "Upload .xlsx",
    "Parse client-side",
    "Error 422",
    "NaN",
    "Levenshtein Threshold",
    "Generate PDF Blob",
]

# Shared JS snippet injected into pages for thorough DOM / WCAG / Brand / Typography audits
DOM_AUDIT_JS = r"""
(opts) => {
  const { screenName, checkSemanticRows, checkTableWrapper, checkNumVnd } = opts;

  function parseColor(str) {
    if (!str) return null;
    str = str.trim().toLowerCase();
    if (str === 'transparent') return [0, 0, 0, 0];
    const m = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\/\s]+([\d.]+))?\s*\)$/);
    if (!m) return null;
    return [
      parseFloat(m[1]),
      parseFloat(m[2]),
      parseFloat(m[3]),
      m[4] === undefined ? 1 : parseFloat(m[4]),
    ];
  }

  function blend(fg, bg) {
    const a = fg[3] + bg[3] * (1 - fg[3]);
    if (a === 0) return [255, 255, 255, 0];
    const r = (fg[0] * fg[3] + bg[0] * bg[3] * (1 - fg[3])) / a;
    const g = (fg[1] * fg[3] + bg[1] * bg[3] * (1 - fg[3])) / a;
    const b = (fg[2] * fg[3] + bg[2] * bg[3] * (1 - fg[3])) / a;
    return [r, g, b, a];
  }

  function luminance(rgb) {
    const c = rgb.slice(0, 3).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrastRatio(c1, c2) {
    const l1 = luminance(c1);
    const l2 = luminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function getEffectiveBg(el) {
    const layers = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = getComputedStyle(cur);
      const bg = parseColor(cs.backgroundColor);
      if (bg && bg[3] > 0) {
        layers.push(bg);
        if (bg[3] >= 0.999) break;
      }
      cur = cur.parentElement;
    }
    let acc = [255, 255, 255, 1]; // default viewport white
    for (let i = layers.length - 1; i >= 0; i--) {
      acc = blend(layers[i], acc);
    }
    return acc;
  }

  function getEffectiveOpacity(el) {
    let op = 1;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      op *= parseFloat(getComputedStyle(cur).opacity || '1');
      cur = cur.parentElement;
    }
    return op;
  }

  function isNearColor(rgba, target, tol = 18) {
    return (
      Math.abs(rgba[0] - target[0]) <= tol &&
      Math.abs(rgba[1] - target[1]) <= tol &&
      Math.abs(rgba[2] - target[2]) <= tol
    );
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'meta', 'link', 'template'].includes(tag)) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    if (el.classList.contains('sr-only')) return false;
    // Check hidden ancestor
    let p = el.parentElement;
    while (p && p.nodeType === 1) {
      const pcs = getComputedStyle(p);
      if (pcs.display === 'none' || pcs.visibility === 'hidden') return false;
      if (p.tagName.toLowerCase() === 'dialog' && !p.open) return false;
      p = p.parentElement;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function isAriaHiddenTree(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.getAttribute('aria-hidden') === 'true') return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function isInsideDisabled(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.disabled || cur.getAttribute('aria-disabled') === 'true') return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function isInteractive(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const tag = cur.tagName.toLowerCase();
      if (['a', 'button', 'summary', 'select', 'option'].includes(tag)) return true;
      if (['tab', 'button', 'link'].includes(cur.getAttribute('role'))) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function selectorOf(el) {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.')
      : '';
    return `${tag}${id}${cls}`;
  }

  function directText(el) {
    let t = '';
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) t += node.textContent;
    }
    return t.replace(/\s+/g, ' ').trim();
  }

  function rgbStr(rgba) {
    return `rgb(${Math.round(rgba[0])}, ${Math.round(rgba[1])}, ${Math.round(rgba[2])})`;
  }

  // 1. Overflow check
  const scrollWidth = document.documentElement.scrollWidth;
  const innerWidth = window.innerWidth;
  const overflow = { scrollWidth, innerWidth, ok: scrollWidth <= innerWidth + 1 };

  // 2. WCAG 2.1 contrast + RED LAW scan
  const redLawViolations = [];
  const contrastFailures = [];
  const contrastWarnings = [];
  const interactiveChecked = { total: 0 };

  const allEls = Array.from(document.querySelectorAll('body *'));
  for (const el of allEls) {
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    const bg = getEffectiveBg(el);
    const fgRaw = parseColor(cs.color) || [0, 0, 0, 1];
    const effOpacity = getEffectiveOpacity(el);
    const fgBlended = blend([fgRaw[0], fgRaw[1], fgRaw[2], fgRaw[3] * effOpacity], bg);
    const tag = el.tagName.toLowerCase();

    // Check RED LAW even for icons (svg) and elements with bg near #10B981 (16,185,129)
    const isEmerald500Bg = isNearColor(bg, [16, 185, 129], 22);
    const txt = directText(el);
    const hasIconChild = el.querySelector && el.querySelector('svg') && tag !== 'svg';
    if (isEmerald500Bg && (txt.length > 0 || tag === 'svg' || hasIconChild)) {
      if (isNearColor(fgBlended, [255, 255, 255], 20)) {
        redLawViolations.push({
          selector: selectorOf(el),
          text: txt.slice(0, 60) || '(icon)',
          fg: rgbStr(fgBlended),
          bg: rgbStr(bg),
        });
      }
      if (tag === 'svg') {
        const stroke = parseColor(cs.stroke);
        const fill = parseColor(cs.fill);
        if (stroke && stroke[3] > 0.5 && isNearColor(stroke, [255, 255, 255], 20)) {
          redLawViolations.push({
            selector: selectorOf(el),
            text: '(svg stroke)',
            fg: rgbStr(stroke),
            bg: rgbStr(bg),
          });
        }
        if (fill && fill[3] > 0.5 && isNearColor(fill, [255, 255, 255], 20)) {
          redLawViolations.push({
            selector: selectorOf(el),
            text: '(svg fill)',
            fg: rgbStr(fill),
            bg: rgbStr(bg),
          });
        }
      }
    }

    if (!txt) continue;
    if (isInsideDisabled(el)) continue;

    // Ignore inputs' own placeholder unless empty; directText skips input value anyway
    const fontSize = parseFloat(cs.fontSize) || 14;
    const fontWeight = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const threshold = isLarge ? 3.0 : 4.5;
    const ratio = contrastRatio(fgBlended, bg);
    const interactive = isInteractive(el);
    if (interactive) interactiveChecked.total += 1;

    if (ratio < threshold) {
      const entry = {
        selector: selectorOf(el),
        text: txt.slice(0, 60),
        fg: rgbStr(fgBlended),
        bg: rgbStr(bg),
        ratio: Number(ratio.toFixed(2)),
        required: threshold,
        fontSize: Number(fontSize.toFixed(1)),
        fontWeight,
        interactive,
        ariaHidden: isAriaHiddenTree(el),
      };
      if (entry.ariaHidden) {
        contrastWarnings.push(entry);
      } else {
        contrastFailures.push(entry);
      }
    }
  }

  // 3. Endorsed Brand checks
  const header = document.querySelector('header');
  const footer = document.querySelector('footer');
  const headerText = header ? header.innerText : '';
  const footerText = footer ? footer.innerText : '';

  const lockups = [];
  const candidates = Array.from(document.querySelectorAll('span')).filter(
    (s) => s.textContent.trim() === 'by Nông Lạc' && isVisible(s)
  );
  for (const byEl of candidates) {
    const parent = byEl.parentElement;
    const nolakEl = parent
      ? Array.from(parent.querySelectorAll('span')).find((s) => s.textContent.trim() === 'NOLAK')
      : null;
    const byCs = getComputedStyle(byEl);
    const nolakCs = nolakEl ? getComputedStyle(nolakEl) : null;
    const bySize = parseFloat(byCs.fontSize);
    const nolakSize = nolakCs ? parseFloat(nolakCs.fontSize) : null;
    const ratio = nolakSize ? bySize / nolakSize : null;
    lockups.push({
      location: byEl.closest('dialog') ? 'dialog' : byEl.closest('footer') ? 'footer' : 'main',
      byFontSize: bySize,
      nolakFontSize: nolakSize,
      ratio: ratio !== null ? Number(ratio.toFixed(4)) : null,
      byColor: byCs.color,
      ratioOk: ratio !== null ? ratio <= 0.285 : false,
      colorOk: byCs.color === 'rgb(71, 85, 105)',
    });
  }

  // 4. ALL CAPS check on headings & buttons (and > 4 words)
  const allCapsIssues = [];
  for (const el of document.querySelectorAll('h1, h2, h3, h4, button, a')) {
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    const txt = el.innerText.replace(/\s+/g, ' ').trim();
    if (!txt) continue;
    const words = txt.split(' ').filter((w) => /[A-Za-zÀ-ỹ]/.test(w));
    if (cs.textTransform === 'uppercase' && words.length > 4) {
      allCapsIssues.push({ type: 'css-uppercase', text: txt.slice(0, 80), words: words.length, selector: selectorOf(el) });
    } else if (cs.textTransform === 'uppercase') {
      allCapsIssues.push({ type: 'css-uppercase-short', text: txt.slice(0, 80), words: words.length, selector: selectorOf(el) });
    } else {
      const letters = txt.replace(/[^A-Za-zÀ-ỹ]/g, '');
      const upperLetters = txt.replace(/[^A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ]/g, '');
      if (words.length > 4 && letters.length > 8 && upperLetters.length / letters.length > 0.85) {
        allCapsIssues.push({ type: 'literal-all-caps', text: txt.slice(0, 80), words: words.length, selector: selectorOf(el) });
      }
    }
  }

  // 5. Vietnamese line-height checks
  const headingLineHeightIssues = [];
  for (const el of document.querySelectorAll('h1, h2, h3')) {
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.lineHeight === 'normal') continue;
    const fs = parseFloat(cs.fontSize);
    const lh = parseFloat(cs.lineHeight);
    const ratio = lh / fs;
    if (ratio < 1.25 - 0.001) {
      headingLineHeightIssues.push({
        selector: selectorOf(el),
        text: el.innerText.slice(0, 50),
        fontSize: Number(fs.toFixed(2)),
        lineHeight: Number(lh.toFixed(2)),
        ratio: Number(ratio.toFixed(3)),
      });
    }
  }

  const cellLineHeightIssues = [];
  const cellsChecked = { total: 0 };
  for (const el of document.querySelectorAll('td, th')) {
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    cellsChecked.total += 1;
    if (cs.lineHeight === 'normal') continue;
    const fs = parseFloat(cs.fontSize);
    const lh = parseFloat(cs.lineHeight);
    const ratio = lh / fs;
    if (ratio < 1.5 - 0.001) {
      cellLineHeightIssues.push({
        selector: selectorOf(el),
        text: el.innerText.slice(0, 40),
        fontSize: Number(fs.toFixed(2)),
        lineHeight: Number(lh.toFixed(2)),
        ratio: Number(ratio.toFixed(3)),
      });
    }
  }

  // 6. SVG Logo N+K check
  const logoSvgs = [];
  for (const svg of document.querySelectorAll('svg[aria-label="NOLAK"], svg[role="img"]')) {
    if (!isVisible(svg)) continue;
    const paths = Array.from(svg.querySelectorAll('path')).map((p) => p.getAttribute('d') || '');
    const fills = Array.from(svg.querySelectorAll('path')).map((p) => p.getAttribute('fill') || '');
    logoSvgs.push({
      role: svg.getAttribute('role'),
      ariaLabel: svg.getAttribute('aria-label'),
      viewBox: svg.getAttribute('viewBox'),
      width: svg.getAttribute('width'),
      height: svg.getAttribute('height'),
      pathCount: paths.length,
      paths,
      fills,
      location: svg.closest('header')
        ? 'header'
        : svg.closest('footer')
          ? 'footer'
          : svg.closest('dialog')
            ? 'dialog'
            : 'main',
    });
  }

  // 7. Microcopy banned terms scan (visible body text, plus open dialog)
  const openDialog = document.querySelector('dialog[open]');
  const bodyText = openDialog ? openDialog.innerText : document.body.innerText;

  // 8. .num-vnd checks
  const numVndItems = [];
  if (checkNumVnd) {
    for (const el of document.querySelectorAll('.num-vnd')) {
      if (!isVisible(el)) continue;
      const cs = getComputedStyle(el);
      const isInput = el.tagName.toLowerCase() === 'input';
      const txt = isInput ? el.value : el.innerText;
      numVndItems.push({
        selector: selectorOf(el),
        tag: el.tagName.toLowerCase(),
        isInput,
        text: txt,
        hasNbspBeforeDong: /\u00A0₫/.test(txt),
        hasSpaceBeforeDong: /[\u00A0 ]₫/.test(txt),
        hasDong: txt.includes('₫'),
        hasNaN: txt.includes('NaN'),
        fontVariantNumeric: cs.fontVariantNumeric,
        textAlign: cs.textAlign,
        whiteSpace: cs.whiteSpace,
        display: cs.display,
        classList: Array.from(el.classList),
      });
    }
  }

  // 9. Table wrapper a11y
  let tableWrapperInfo = null;
  if (checkTableWrapper) {
    const tw = document.querySelector('.table-wrapper');
    if (tw) {
      const labelledBy = tw.getAttribute('aria-labelledby');
      const labelEl = labelledBy ? document.getElementById(labelledBy) : null;
      tableWrapperInfo = {
        exists: true,
        tabindex: tw.getAttribute('tabindex'),
        role: tw.getAttribute('role'),
        ariaLabelledby: labelledBy,
        labelTargetExists: Boolean(labelEl),
        labelText: labelEl ? labelEl.textContent.trim() : null,
      };
    } else {
      tableWrapperInfo = { exists: false };
    }
  }

  // 10. Semantic reconciliation rows
  const semanticRows = [];
  if (checkSemanticRows) {
    for (const cls of ['row-exact', 'row-fuzzy', 'row-mismatch']) {
      const rows = Array.from(document.querySelectorAll(`tr.${cls}`));
      if (rows.length === 0) {
        semanticRows.push({ cls, count: 0 });
        continue;
      }
      const sample = rows[0];
      const cs = getComputedStyle(sample);
      const bg = getEffectiveBg(sample);
      const fg = parseColor(cs.color) || [0, 0, 0, 1];
      const ratio = contrastRatio(blend(fg, bg), bg);
      const firstTd = sample.querySelector('td:first-child');
      const firstTdCs = firstTd ? getComputedStyle(firstTd) : null;
      const missingIconCount = rows.filter((r) => {
        const icon = r.querySelector('td:first-child svg');
        return !icon || !isVisible(icon);
      }).length;
      // Also check text inside td of this row
      const tdContrasts = Array.from(sample.querySelectorAll('td')).map((td) => {
        const tcs = getComputedStyle(td);
        const tbg = getEffectiveBg(td);
        const tfg = parseColor(tcs.color) || [0, 0, 0, 1];
        return Number(contrastRatio(blend(tfg, tbg), tbg).toFixed(2));
      });
      semanticRows.push({
        cls,
        count: rows.length,
        fg: rgbStr(fg),
        bg: rgbStr(bg),
        ratio: Number(ratio.toFixed(2)),
        minTdRatio: Math.min(...tdContrasts),
        missingIconCount,
        firstTdBoxShadow: firstTdCs ? firstTdCs.boxShadow : '',
        rowBorderInlineStart: cs.borderInlineStartWidth + ' ' + cs.borderInlineStartColor,
      });
    }
  }

  return {
    screenName,
    overflow,
    interactiveChecked: interactiveChecked.total,
    redLawViolations,
    contrastFailures,
    contrastWarnings,
    headerText,
    footerText,
    lockups,
    allCapsIssues,
    headingLineHeightIssues,
    cellsChecked: cellsChecked.total,
    cellLineHeightIssues,
    logoSvgs,
    bodyText,
    numVndItems,
    tableWrapperInfo,
    semanticRows,
  };
}
"""


class AuditTracker:
    def __init__(self) -> None:
        self.results: list[dict[str, Any]] = []

    def add(self, category: str, check: str, status: str, detail: str, evidence: Any = None) -> None:
        assert status in ("PASS", "FAIL", "WARN"), f"Invalid status: {status}"
        entry = {
            "category": category,
            "check": check,
            "status": status,
            "detail": detail,
        }
        if evidence is not None:
            entry["evidence"] = evidence
        self.results.append(entry)
        tag = {"PASS": "[PASS]", "FAIL": "[FAIL]", "WARN": "[WARN]"}[status]
        print(f"{tag} {category} | {check}: {detail}")

    def summary(self) -> dict[str, int]:
        return {
            "total": len(self.results),
            "pass": sum(1 for r in self.results if r["status"] == "PASS"),
            "warn": sum(1 for r in self.results if r["status"] == "WARN"),
            "fail": sum(1 for r in self.results if r["status"] == "FAIL"),
        }


def read_png_dimensions(path: Path) -> tuple[int, int] | None:
    data = path.read_bytes()
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    ihdr_type = data[12:16]
    if ihdr_type != b"IHDR":
        return None
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def check_static_assets(tracker: AuditTracker) -> None:
    expected_pngs = {
        "og/og-nolak-1200x630.png": (1200, 630),
        "og/fb-cover-820x312.png": (820, 312),
        "favicon-16x16.png": (16, 16),
        "favicon-32x32.png": (32, 32),
    }
    for rel, (ew, eh) in expected_pngs.items():
        for root_name, root in [("public", PUBLIC_DIR), ("dist", DIST_DIR)]:
            p = root / rel
            if not p.exists():
                tracker.add("Assets", f"{root_name}/{rel}", "FAIL", "File missing")
                continue
            dims = read_png_dimensions(p)
            if dims == (ew, eh):
                tracker.add(
                    "Assets",
                    f"{root_name}/{rel}",
                    "PASS",
                    f"PNG IHDR = {dims[0]}×{dims[1]} ({p.stat().st_size} bytes)",
                )
            else:
                tracker.add(
                    "Assets",
                    f"{root_name}/{rel}",
                    "FAIL",
                    f"Expected {ew}×{eh}, got {dims}",
                )

    # Check index.html & dist/index.html meta tags
    for name, html_path in [("index.html", APP_DIR / "index.html"), ("dist/index.html", DIST_DIR / "index.html")]:
        content = html_path.read_text(encoding="utf-8")
        og_title_m = re.search(
            r'<meta\s+property=["\']og:title["\']\s+content=["\']([^"\']*)["\']',
            content,
            flags=re.IGNORECASE,
        )
        og_title = og_title_m.group(1) if og_title_m else ""
        if og_title and "nông lạc" not in og_title.lower() and "nong lac" not in og_title.lower():
            tracker.add("OG/Meta", f"{name} og:title", "PASS", f'Clean og:title="{og_title}"')
        else:
            tracker.add("OG/Meta", f"{name} og:title", "FAIL", f'Invalid og:title="{og_title}"')

        # Ensure no external font CDN references in HTML
        ext_links = re.findall(r'https?://(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.)[^"\'\s>]*', content, flags=re.I)
        if not ext_links:
            tracker.add("OG/Meta", f"{name} no external CDN", "PASS", "No external font/CDN URLs")
        else:
            tracker.add("OG/Meta", f"{name} no external CDN", "FAIL", f"Found external CDN URLs: {ext_links}")

    # Check favicon.svg has no Nong Lac & correct N+K paths
    fav_svg = (PUBLIC_DIR / "favicon.svg").read_text(encoding="utf-8")
    has_all_paths = all(p in fav_svg for p in EXPECTED_LOGO_PATHS)
    has_nonglac = "nông lạc" in fav_svg.lower()
    if has_all_paths and not has_nonglac:
        tracker.add("Assets", "public/favicon.svg", "PASS", "Exact 3 N+K paths, no endorsement text")
    else:
        tracker.add(
            "Assets",
            "public/favicon.svg",
            "FAIL",
            f"has_all_paths={has_all_paths}, has_nonglac={has_nonglac}",
        )

    # Check OG SVG background #172554
    og_svg_path = PUBLIC_DIR / "og/og-nolak-1200x630.svg"
    if og_svg_path.exists():
        og_svg = og_svg_path.read_text(encoding="utf-8")
        if "#172554" in og_svg.upper() or "#172554" in og_svg.lower():
            tracker.add("Assets", "public/og/og-nolak-1200x630.svg", "PASS", "Contains #172554 Navy 900 background")
        else:
            tracker.add("Assets", "public/og/og-nolak-1200x630.svg", "FAIL", "Missing #172554 background")

    # Check local fonts for PDF export
    for fname in ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf"]:
        fp = DIST_DIR / "fonts" / fname
        if fp.exists() and fp.stat().st_size > 50_000:
            tracker.add("Assets", f"dist/fonts/{fname}", "PASS", f"Bundled ({fp.stat().st_size} bytes)")
        else:
            tracker.add("Assets", f"dist/fonts/{fname}", "FAIL", f"Missing or too small: {fp}")


def wait_for_server(url: str, timeout_s: float = 15.0) -> None:
    deadline = time.time() + timeout_s
    last_err = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2.0) as resp:
                if resp.status == 200:
                    return
        except (urllib.error.URLError, TimeoutError, ConnectionResetError) as e:
            last_err = e
            time.sleep(0.25)
    raise RuntimeError(f"Server at {url} did not return 200 OK within {timeout_s}s: {last_err}")


def check_vnd_format(text: str) -> tuple[bool, str]:
    """Validate Vietnamese currency formatting: dot thousands, optional comma decimals, space/NBSP + ₫."""
    s = text.strip()
    if not s or s == "—":
        return True, "empty-dash"
    if "NaN" in s:
        return False, "contains NaN"
    if "₫" not in s:
        return False, "missing ₫"
    pat = re.compile(r"^-?\d{1,3}(?:\.\d{3})*(?:,\d+)?[\u00A0 ]₫$")
    if not pat.match(s):
        return False, f"unexpected format: {repr(s)}"
    if "\u00A0₫" not in s:
        return True, "ascii-space-instead-of-nbsp"
    return True, "ok-nbsp"


def evaluate_dom_results(
    tracker: AuditTracker,
    data: dict[str, Any],
    *,
    expect_endorsed_in_main: bool = False,
    skip_header_footer: bool = False,
    check_semantic_rows: bool = False,
    check_table_wrapper: bool = False,
    check_num_vnd: bool = False,
) -> None:
    scr = data["screenName"]

    # Overflow
    ov = data["overflow"]
    tracker.add(
        scr,
        "No horizontal overflow",
        "PASS" if ov["ok"] else "FAIL",
        f"scrollWidth={ov['scrollWidth']} <= innerWidth={ov['innerWidth']}",
    )

    # RED LAW
    if not data["redLawViolations"]:
        tracker.add(scr, "WCAG RED LAW (no white on #10B981)", "PASS", "0 violations")
    else:
        tracker.add(
            scr,
            "WCAG RED LAW (no white on #10B981)",
            "FAIL",
            f"{len(data['redLawViolations'])} violations",
            data["redLawViolations"][:10],
        )

    # General WCAG 2.1 contrast
    if not data["contrastFailures"]:
        msg = f"All visible active text passed (interactive checked: {data['interactiveChecked']})"
        if data["contrastWarnings"]:
            msg += f"; {len(data['contrastWarnings'])} aria-hidden decorative note(s)"
        tracker.add(
            scr,
            "WCAG 2.1 text contrast (>=4.5:1 / >=3.0:1 large)",
            "PASS" if not data["contrastWarnings"] else "WARN",
            msg,
            data["contrastWarnings"][:10] if data["contrastWarnings"] else None,
        )
    else:
        tracker.add(
            scr,
            "WCAG 2.1 text contrast (>=4.5:1 / >=3.0:1 large)",
            "FAIL",
            f"{len(data['contrastFailures'])} element(s) below threshold",
            data["contrastFailures"][:15],
        )

    # Endorsed brand checks
    if not skip_header_footer:
        header_bad = ("nông lạc" in data["headerText"].lower()) or ("by nông lạc" in data["headerText"].lower())
        tracker.add(
            scr,
            "Header clean (no Nông Lạc)",
            "PASS" if not header_bad else "FAIL",
            "Header contains no Nông Lạc text" if not header_bad else f"Found in header: {data['headerText']!r}",
        )
        ft = data["footerText"]
        has_all_footer = (ENDORSED_LABEL in ft) and (LEGAL_ENTITY in ft) and (LEGAL_DOMAIN in ft)
        tracker.add(
            scr,
            "Footer endorsement complete",
            "PASS" if has_all_footer else "FAIL",
            f"by Nông Lạc={ENDORSED_LABEL in ft}, entity={LEGAL_ENTITY in ft}, domain={LEGAL_DOMAIN in ft}",
        )

    if expect_endorsed_in_main:
        bt = data["bodyText"]
        has_all_main = (ENDORSED_LABEL in bt) and (LEGAL_ENTITY in bt) and (LEGAL_DOMAIN in bt)
        tracker.add(
            scr,
            "Required endorsement content present",
            "PASS" if has_all_main else "FAIL",
            f"by Nông Lạc={ENDORSED_LABEL in bt}, entity={LEGAL_ENTITY in bt}, domain={LEGAL_DOMAIN in bt}",
        )

    # EndorsedBrandLockup size ratio & color
    if data["lockups"]:
        bad_lockups = [lk for lk in data["lockups"] if not (lk["ratioOk"] and lk["colorOk"])]
        if not bad_lockups:
            summary = ", ".join(
                f"{lk['location']}:{lk['byFontSize']}/{lk['nolakFontSize']}={lk['ratio']*100:.1f}% {lk['byColor']}"
                for lk in data["lockups"]
            )
            tracker.add(scr, "EndorsedBrandLockup ratio <=28% & #475569", "PASS", summary)
        else:
            tracker.add(scr, "EndorsedBrandLockup ratio <=28% & #475569", "FAIL", "Invalid lockup(s)", bad_lockups)

    # ALL CAPS
    long_caps = [i for i in data["allCapsIssues"] if i["words"] > 4]
    short_caps = [i for i in data["allCapsIssues"] if i["words"] <= 4]
    if not long_caps and not short_caps:
        tracker.add(scr, "No ALL CAPS headings/buttons", "PASS", "0 uppercase violations")
    elif long_caps:
        tracker.add(scr, "No ALL CAPS (>4 words)", "FAIL", f"{len(long_caps)} violation(s)", long_caps)
    else:
        tracker.add(scr, "No ALL CAPS (<=4 words CSS uppercase)", "WARN", f"{len(short_caps)} short uppercase item(s)", short_caps)

    # Vietnamese line-height headings
    if not data["headingLineHeightIssues"]:
        tracker.add(scr, "Heading line-height >= 1.25", "PASS", "All h1-h3 safe for Vietnamese diacritics")
    else:
        tracker.add(
            scr,
            "Heading line-height >= 1.25",
            "FAIL",
            f"{len(data['headingLineHeightIssues'])} heading(s) too tight",
            data["headingLineHeightIssues"],
        )

    # Table cells line-height
    if data["cellsChecked"] > 0:
        if not data["cellLineHeightIssues"]:
            tracker.add(
                scr,
                "Table cell (td/th) line-height >= 1.5",
                "PASS",
                f"All {data['cellsChecked']} visible cells >= 1.5",
            )
        else:
            tracker.add(
                scr,
                "Table cell (td/th) line-height >= 1.5",
                "FAIL",
                f"{len(data['cellLineHeightIssues'])}/{data['cellsChecked']} cell(s) < 1.5",
                data["cellLineHeightIssues"][:10],
            )

    # SVG logo N+K
    logo_issues = []
    for lg in data["logoSvgs"]:
        if lg["ariaLabel"] == "NOLAK":
            if lg["role"] != "img":
                logo_issues.append({"loc": lg["location"], "issue": f"role={lg['role']!r}"})
            if lg["viewBox"] != "0 0 32 32":
                logo_issues.append({"loc": lg["location"], "issue": f"viewBox={lg['viewBox']!r}"})
            if lg["paths"] != EXPECTED_LOGO_PATHS:
                logo_issues.append({"loc": lg["location"], "issue": "paths mismatch", "paths": lg["paths"]})
    if not data["logoSvgs"]:
        tracker.add(scr, "SVG Logo N+K exact 3 paths", "WARN", "No visible NOLAK SVG logo found")
    elif not logo_issues:
        locs = ", ".join(lg["location"] for lg in data["logoSvgs"] if lg["ariaLabel"] == "NOLAK")
        tracker.add(scr, "SVG Logo N+K exact 3 paths", "PASS", f"Verified at: {locs}")
    else:
        tracker.add(scr, "SVG Logo N+K exact 3 paths", "FAIL", "SVG logo defect(s)", logo_issues)

    # Microcopy banned terms
    found_banned = []
    for term in BANNED_MICROCOPY:
        if term == "NaN":
            if re.search(r"\bNaN\b", data["bodyText"]):
                found_banned.append(term)
        else:
            if term.lower() in data["bodyText"].lower():
                found_banned.append(term)
    if not found_banned:
        tracker.add(scr, "Zero banned technical microcopy", "PASS", "None of 6 banned strings found")
    else:
        tracker.add(scr, "Zero banned technical microcopy", "FAIL", f"Found: {found_banned}")

    # .num-vnd checks
    if check_num_vnd:
        display_items = [it for it in data["numVndItems"] if not it["isInput"]]
        input_items = [it for it in data["numVndItems"] if it["isInput"]]
        issues = []
        nbsp_warnings = []
        for it in display_items:
            if "tabular-nums" not in it["fontVariantNumeric"]:
                issues.append({**it, "reason": "missing tabular-nums"})
            if it["textAlign"] != "right":
                issues.append({**it, "reason": f"text-align={it['textAlign']}"})
            if it["whiteSpace"] != "nowrap":
                issues.append({**it, "reason": f"white-space={it['whiteSpace']}"})
            ok_fmt, fmt_note = check_vnd_format(it["text"])
            if not ok_fmt:
                issues.append({**it, "reason": f"bad VND format: {fmt_note}"})
            elif fmt_note == "ascii-space-instead-of-nbsp":
                nbsp_warnings.append(it)
            # Flag conflicting Tailwind text-left class with .num-vnd
            if "text-left" in it["classList"]:
                nbsp_warnings.append({**it, "reason": "conflicting class 'text-left' overridden by unlayered .num-vnd"})

        for it in input_items:
            if "tabular-nums" not in it["fontVariantNumeric"]:
                issues.append({**it, "reason": "input missing tabular-nums"})
            if it["textAlign"] != "right":
                issues.append({**it, "reason": f"input text-align={it['textAlign']}"})
            if it["hasNaN"]:
                issues.append({**it, "reason": "input has NaN"})

        if not display_items and not input_items:
            tracker.add(scr, ".num-vnd tabular/align/format", "WARN", "No .num-vnd elements found")
        elif issues:
            tracker.add(scr, ".num-vnd tabular/align/format", "FAIL", f"{len(issues)} issue(s)", issues[:10])
        elif nbsp_warnings:
            tracker.add(
                scr,
                ".num-vnd tabular/align/format",
                "WARN",
                f"{len(display_items)} display + {len(input_items)} input valid, {len(nbsp_warnings)} note(s)",
                nbsp_warnings[:10],
            )
        else:
            tracker.add(
                scr,
                ".num-vnd tabular/align/format",
                "PASS",
                f"{len(display_items)} display + {len(input_items)} input elements verified (tabular-nums, right, nowrap, VNĐ)",
            )

    # .table-wrapper a11y
    if check_table_wrapper:
        tw = data["tableWrapperInfo"]
        ok = (
            tw
            and tw.get("exists")
            and tw.get("tabindex") == "0"
            and tw.get("role") == "region"
            and tw.get("labelTargetExists")
        )
        tracker.add(
            scr,
            ".table-wrapper a11y (tabindex=0, role=region, aria-labelledby)",
            "PASS" if ok else "FAIL",
            json.dumps(tw, ensure_ascii=False),
        )

    # Semantic rows
    if check_semantic_rows:
        bad = []
        details = []
        for sr in data["semanticRows"]:
            if sr["count"] == 0:
                bad.append(f"{sr['cls']}: 0 rows rendered")
                continue
            details.append(f"{sr['cls']}({sr['count']}): {sr['fg']} on {sr['bg']} = {sr['ratio']}:1 (min td {sr['minTdRatio']}:1, missingIcon={sr['missingIconCount']})")
            if sr["ratio"] < 4.5 or sr["minTdRatio"] < 4.5:
                bad.append(f"{sr['cls']} contrast < 4.5:1 ({sr['ratio']}/{sr['minTdRatio']})")
            if sr["cls"] in ("row-fuzzy", "row-mismatch") and sr["missingIconCount"] > 0:
                bad.append(f"{sr['cls']} missing icon in {sr['missingIconCount']} row(s)")
        tracker.add(
            scr,
            "Semantic rows contrast >=4.5:1 & warning icons",
            "PASS" if not bad else "FAIL",
            "; ".join(details) if not bad else f"Defects: {bad} | {'; '.join(details)}",
        )


def run_audit() -> int:
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    DOWNLOAD_TMP_DIR.mkdir(parents=True, exist_ok=True)
    tracker = AuditTracker()

    # Static assets / OG / Favicons / index.html
    check_static_assets(tracker)

    # Launch production-like server
    env = os.environ.copy()
    env["PORT"] = str(PORT)
    server_proc = subprocess.Popen(
        ["node", "server.mjs"],
        cwd=str(APP_DIR),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        start_new_session=True,
    )

    network_logs: list[dict[str, Any]] = []
    console_errors: list[str] = []
    page_errors: list[str] = []

    try:
        wait_for_server(f"{BASE_URL}/", timeout_s=15.0)
        tracker.add("Server", "Startup", "PASS", f"{BASE_URL}/ responded 200 OK")

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=["--no-sandbox", "--disable-dev-shm-usage"],
            )

            # ===== DESKTOP 1440x900 =====
            context = browser.new_context(
                viewport={"width": 1440, "height": 900},
                accept_downloads=True,
            )
            page = context.new_page()

            def on_request(req: Any) -> None:
                post_data = None
                try:
                    post_data = req.post_data_buffer
                except Exception:
                    post_data = None
                network_logs.append(
                    {
                        "method": req.method,
                        "url": req.url,
                        "resource_type": req.resource_type,
                        "post_data_size": len(post_data) if post_data else 0,
                    }
                )

            def on_console(msg: Any) -> None:
                if msg.type == "error":
                    console_errors.append(msg.text)

            def on_pageerror(err: Any) -> None:
                page_errors.append(str(err))

            page.on("request", on_request)
            page.on("console", on_console)
            page.on("pageerror", on_pageerror)

            # --- 1. Home Hub (Desktop) ---
            page.goto(f"{BASE_URL}/#/", wait_until="networkidle")
            page.wait_for_timeout(400)
            hub_data = page.evaluate(
                DOM_AUDIT_JS,
                {"screenName": "Hub (Desktop 1440×900)", "checkSemanticRows": False, "checkTableWrapper": False, "checkNumVnd": False},
            )
            evaluate_dom_results(tracker, hub_data)
            page.screenshot(path=str(SCREENSHOT_DIR / "hub-desktop.png"), full_page=True)

            # Verify local fonts loaded via document.fonts
            loaded_fonts = page.evaluate("""async () => {
              await document.fonts.ready;
              return [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))];
            }""")
            tracker.add(
                "Typography",
                "Local @fontsource fonts loaded",
                "PASS" if any("Inter" in f for f in loaded_fonts) and any("Plus Jakarta Sans" in f for f in loaded_fonts) else "FAIL",
                f"Loaded font families: {loaded_fonts}",
            )

            # --- 2. Privacy Modal ---
            page.locator("header").get_by_role("button", name="Cam kết Bảo mật").click()
            page.wait_for_timeout(300)
            privacy_info = page.evaluate(r"""() => {
              const d = document.querySelector('dialog[open]');
              if (!d) return { exists: false };
              return {
                exists: true,
                tagName: d.tagName,
                role: d.getAttribute('role'),
                ariaModal: d.getAttribute('aria-modal'),
                ariaLabelledby: d.getAttribute('aria-labelledby'),
                closedBy: d.getAttribute('closedby'),
                text: d.innerText,
              };
            }""")
            ok_privacy_dialog = (
                privacy_info.get("exists")
                and privacy_info.get("tagName") == "DIALOG"
                and privacy_info.get("role") is None
                and privacy_info.get("ariaModal") is None
                and bool(privacy_info.get("ariaLabelledby"))
            )
            tracker.add(
                "Privacy Modal",
                "Native <dialog> semantics (no role/aria-modal)",
                "PASS" if ok_privacy_dialog else "FAIL",
                json.dumps({k: v for k, v in privacy_info.items() if k != "text"}, ensure_ascii=False),
            )
            privacy_dom = page.evaluate(
                DOM_AUDIT_JS,
                {"screenName": "Privacy Modal", "checkSemanticRows": False, "checkTableWrapper": False, "checkNumVnd": False},
            )
            evaluate_dom_results(
                tracker,
                privacy_dom,
                expect_endorsed_in_main=True,
                skip_header_footer=True,
            )
            page.screenshot(path=str(SCREENSHOT_DIR / "privacy-modal-desktop.png"), full_page=False)

            page.keyboard.press("Escape")
            page.wait_for_timeout(250)
            still_open = page.evaluate("() => Boolean(document.querySelector('dialog[open]'))")
            tracker.add(
                "Privacy Modal",
                "Closes with Escape key",
                "PASS" if not still_open else "FAIL",
                "Closed cleanly on Esc" if not still_open else "Dialog remained open after Esc",
            )

            # --- 3. Terms Modal ---
            page.locator("footer").get_by_role("button", name="Điều khoản Sử dụng").click()
            page.wait_for_timeout(300)
            terms_info = page.evaluate(r"""() => {
              const d = document.querySelector('dialog[open]');
              if (!d) return { exists: false };
              return {
                exists: true,
                tagName: d.tagName,
                role: d.getAttribute('role'),
                ariaModal: d.getAttribute('aria-modal'),
                ariaLabelledby: d.getAttribute('aria-labelledby'),
                closedBy: d.getAttribute('closedby'),
              };
            }""")
            ok_terms_dialog = (
                terms_info.get("exists")
                and terms_info.get("tagName") == "DIALOG"
                and terms_info.get("role") is None
                and terms_info.get("ariaModal") is None
                and bool(terms_info.get("ariaLabelledby"))
            )
            tracker.add(
                "Terms Modal",
                "Native <dialog> semantics",
                "PASS" if ok_terms_dialog else "FAIL",
                json.dumps(terms_info, ensure_ascii=False),
            )
            page.keyboard.press("Escape")
            page.wait_for_timeout(250)
            terms_still_open = page.evaluate("() => Boolean(document.querySelector('dialog[open]'))")
            tracker.add(
                "Terms Modal",
                "Closes cleanly",
                "PASS" if not terms_still_open else "FAIL",
                "Closed cleanly on Esc" if not terms_still_open else "Remained open after Esc",
            )

            # --- 4. About View (#/about) ---
            page.goto(f"{BASE_URL}/#/about", wait_until="networkidle")
            page.wait_for_timeout(350)
            about_data = page.evaluate(
                DOM_AUDIT_JS,
                {"screenName": "About (#/about Desktop)", "checkSemanticRows": False, "checkTableWrapper": False, "checkNumVnd": False},
            )
            evaluate_dom_results(tracker, about_data, expect_endorsed_in_main=True)
            page.screenshot(path=str(SCREENSHOT_DIR / "about-desktop.png"), full_page=True)

            # --- 5. NOLAK Sheet (#/sheet) ---
            page.goto(f"{BASE_URL}/#/sheet", wait_until="networkidle")
            page.wait_for_timeout(350)
            sheet_idle_text = page.inner_text("main")
            has_tp1 = "xử lý ngay trên máy bạn" in sheet_idle_text.lower() and "không gửi lên mạng" in sheet_idle_text.lower()
            tracker.add(
                "NOLAK Sheet",
                "Touchpoint 1 (idle privacy microcopy)",
                "PASS" if has_tp1 else "FAIL",
                "Visible idle trust message" if has_tp1 else "Missing idle privacy hint",
            )

            # Click 1-click sample data
            page.get_by_role("button", name="Thử ngay với bộ dữ liệu mẫu").click()
            page.wait_for_selector(".table-wrapper tbody tr", timeout=10000)
            page.wait_for_timeout(450)

            sheet_text = page.inner_text("main")
            kpi_labels = ["Tổng dòng rà soát", "Khớp 100%", "Khớp gần đúng", "Lỗi / Lệch", "Tổng chênh lệch tuyệt đối"]
            missing_kpis = [k for k in kpi_labels if k not in sheet_text]
            tracker.add(
                "NOLAK Sheet",
                "KPI cards rendered",
                "PASS" if not missing_kpis else "FAIL",
                "All 5 KPIs present" if not missing_kpis else f"Missing: {missing_kpis}",
            )

            # Check filter tabs work
            tab_names = ["Tất cả", "Khớp 100%", "Khớp gần đúng", "Lỗi / Lệch", "Ô tiền bất thường"]
            tab_counts: dict[str, int] = {}
            missing_tabs = []
            for tname in tab_names:
                btn = page.get_by_role("tab", name=tname)
                if btn.count() == 0:
                    missing_tabs.append(tname)
                    continue
                btn.first.click()
                page.wait_for_timeout(120)
                tab_counts[tname] = page.locator(".table-wrapper tbody tr").count()
            # Restore "Tất cả"
            page.get_by_role("tab", name="Tất cả").first.click()
            page.wait_for_timeout(120)
            tracker.add(
                "NOLAK Sheet",
                "Filter tabs interactive",
                "PASS" if not missing_tabs else "FAIL",
                f"Visible rows per tab: {tab_counts}" if not missing_tabs else f"Missing tabs: {missing_tabs}",
            )

            # Touchpoint 3 jump banner test
            jump_btn = page.locator('[role="alert"] button').first
            jump_exists = jump_btn.count() > 0
            pulse_detected = False
            if jump_exists:
                jump_btn.click()
                page.wait_for_timeout(250)
                pulse_detected = page.locator("tr.row-highlight-pulse").count() > 0
            tracker.add(
                "NOLAK Sheet",
                "Touchpoint 3 anomaly jump banner",
                "PASS" if (jump_exists and pulse_detected) else "FAIL",
                f"jump_exists={jump_exists}, row_highlighted={pulse_detected}",
            )

            # Run full DOM audit on Sheet results
            sheet_data = page.evaluate(
                DOM_AUDIT_JS,
                {
                    "screenName": "Sheet (#/sheet Desktop)",
                    "checkSemanticRows": True,
                    "checkTableWrapper": True,
                    "checkNumVnd": True,
                },
            )
            evaluate_dom_results(
                tracker,
                sheet_data,
                check_semantic_rows=True,
                check_table_wrapper=True,
                check_num_vnd=True,
            )

            page.screenshot(path=str(SCREENSHOT_DIR / "sheet-desktop.png"), full_page=True)

            # XLSX export download test
            net_count_before_xlsx = len(network_logs)
            with page.expect_download(timeout=10000) as dl_info:
                page.get_by_role("button", name="Tải bảng kết quả").first.click()
            dl = dl_info.value
            xlsx_path = DOWNLOAD_TMP_DIR / dl.suggested_filename
            dl.save_as(str(xlsx_path))
            xlsx_bytes = xlsx_path.read_bytes()
            net_after_xlsx = [
                n for n in network_logs[net_count_before_xlsx:]
                if not n["url"].startswith("blob:") and not n["url"].startswith("data:")
            ]
            ok_xlsx = (
                dl.suggested_filename.endswith(".xlsx")
                and len(xlsx_bytes) > 1000
                and xlsx_bytes[:4] == b"PK\x03\x04"
                and len(net_after_xlsx) == 0
            )
            tracker.add(
                "NOLAK Sheet",
                "Export .xlsx local download (0 network requests)",
                "PASS" if ok_xlsx else "FAIL",
                f"file={dl.suggested_filename}, size={len(xlsx_bytes)}B, magic={xlsx_bytes[:4]!r}, net_calls={len(net_after_xlsx)}",
            )

            # --- 6. NOLAK Bill (#/bill) ---
            page.goto(f"{BASE_URL}/#/bill", wait_until="networkidle")
            page.wait_for_timeout(350)
            bill_idle_text = page.inner_text("main")
            has_bill_tp1 = "xử lý ngay trên máy bạn" in bill_idle_text.lower() and "không gửi lên mạng" in bill_idle_text.lower()
            tracker.add(
                "NOLAK Bill",
                "Touchpoint 1 (idle privacy microcopy)",
                "PASS" if has_bill_tp1 else "FAIL",
                "Visible idle trust message" if has_bill_tp1 else "Missing idle privacy hint",
            )

            page.get_by_role("button", name="Tạo 4 hóa đơn mẫu").click()
            page.wait_for_selector("text=Danh sách hóa đơn (4)", timeout=10000)
            page.wait_for_timeout(450)

            bill_data = page.evaluate(
                DOM_AUDIT_JS,
                {
                    "screenName": "Bill (#/bill Desktop)",
                    "checkSemanticRows": False,
                    "checkTableWrapper": False,
                    "checkNumVnd": True,
                },
            )
            evaluate_dom_results(tracker, bill_data, check_num_vnd=True)

            # Verify A4 preview geometry & content
            a4_info = page.evaluate(r"""() => {
              const allDivs = Array.from(document.querySelectorAll('div'));
              const frame = allDivs.find((d) => d.style.aspectRatio === '210 / 297' || d.style.aspectRatio === '210/297');
              if (!frame) return { found: false };
              const fRect = frame.getBoundingClientRect();
              const text = frame.innerText;
              const marginEl = allDivs.find((d) => d.textContent.includes('Lề đóng gáy 20mm') && d.parentElement === frame);
              const marginWidthPct = marginEl ? (marginEl.getBoundingClientRect().width / fRect.width) * 100 : null;
              const sigEl = allDivs.find((d) => d.textContent.includes('Người lập biểu') && d.textContent.includes('Phê duyệt') && d.parentElement === frame);
              const sigBottomPct = sigEl ? ((fRect.bottom - sigEl.getBoundingClientRect().bottom) / fRect.height) * 100 : null;
              const footerEl = allDivs.find((d) => d.textContent.includes('Gom bởi NOLAK Bill (by Nông Lạc)') && d.parentElement === frame);
              const footerHeightPct = footerEl ? (footerEl.getBoundingClientRect().height / fRect.height) * 100 : null;
              const hasMonoLogo = footerEl ? Boolean(footerEl.querySelector('svg[aria-label="NOLAK"]')) : false;
              return {
                found: true,
                aspect: Number((fRect.width / fRect.height).toFixed(4)),
                expectedAspect: Number((210 / 297).toFixed(4)),
                marginWidthPct: marginWidthPct !== null ? Number(marginWidthPct.toFixed(2)) : null,
                sigBottomPct: sigBottomPct !== null ? Number(sigBottomPct.toFixed(2)) : null,
                footerHeightPct: footerHeightPct !== null ? Number(footerHeightPct.toFixed(2)) : null,
                hasFooterText: text.includes('Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn'),
                hasSignatures: text.includes('Người lập biểu') && text.includes('Kế toán kiểm tra') && text.includes('Phê duyệt'),
                hasMonoLogo,
              };
            }""")
            a4_ok = (
                a4_info.get("found")
                and abs(a4_info.get("aspect", 0) - 210 / 297) < 0.02
                and a4_info.get("marginWidthPct") is not None
                and abs(a4_info["marginWidthPct"] - (20 / 210) * 100) < 0.8
                and a4_info.get("sigBottomPct") is not None
                and abs(a4_info["sigBottomPct"] - (30 / 297) * 100) < 1.0
                and a4_info.get("footerHeightPct") is not None
                and abs(a4_info["footerHeightPct"] - (10 / 297) * 100) < 0.8
                and a4_info.get("hasFooterText")
                and a4_info.get("hasSignatures")
                and a4_info.get("hasMonoLogo")
            )
            tracker.add(
                "NOLAK Bill",
                "A4 preview geometry (20mm margin, sig y>=30mm, 10mm footer)",
                "PASS" if a4_ok else "FAIL",
                json.dumps(a4_info, ensure_ascii=False),
            )

            page.screenshot(path=str(SCREENSHOT_DIR / "bill-desktop.png"), full_page=True)

            # PDF export download test
            net_count_before_pdf = len(network_logs)
            with page.expect_download(timeout=20000) as pdf_dl_info:
                page.get_by_role("button", name="Tải PDF trình ký").click()
            pdf_dl = pdf_dl_info.value
            pdf_path = DOWNLOAD_TMP_DIR / pdf_dl.suggested_filename
            pdf_dl.save_as(str(pdf_path))
            pdf_bytes = pdf_path.read_bytes()
            net_after_pdf = [
                n for n in network_logs[net_count_before_pdf:]
                if not n["url"].startswith("blob:") and not n["url"].startswith("data:")
            ]
            # Only local font fetches are expected on first PDF export
            bad_pdf_net = [
                n for n in net_after_pdf
                if not (urlparse(n["url"]).hostname in ("localhost", "127.0.0.1") and n["method"] == "GET" and "/fonts/" in n["url"])
            ]
            ok_pdf = (
                pdf_dl.suggested_filename.endswith(".pdf")
                and len(pdf_bytes) > 10_240
                and pdf_bytes[:5] == b"%PDF-"
                and len(bad_pdf_net) == 0
            )
            tracker.add(
                "NOLAK Bill",
                "Export PDF trình ký (>10KB, %PDF-, local-only)",
                "PASS" if ok_pdf else "FAIL",
                f"file={pdf_dl.suggested_filename}, size={len(pdf_bytes)}B, header={pdf_bytes[:8]!r}, font_fetches={len(net_after_pdf)}, unexpected_net={len(bad_pdf_net)}",
            )

            context.close()

            # ===== MOBILE 390x844 =====
            m_context = browser.new_context(viewport={"width": 390, "height": 844})
            m_page = m_context.new_page()
            m_page.on("request", on_request)
            m_page.on("console", on_console)
            m_page.on("pageerror", on_pageerror)

            # Hub Mobile
            m_page.goto(f"{BASE_URL}/#/", wait_until="networkidle")
            m_page.wait_for_timeout(400)
            hub_m_data = m_page.evaluate(
                DOM_AUDIT_JS,
                {"screenName": "Hub (Mobile 390×844)", "checkSemanticRows": False, "checkTableWrapper": False, "checkNumVnd": False},
            )
            evaluate_dom_results(tracker, hub_m_data)
            m_page.screenshot(path=str(SCREENSHOT_DIR / "hub-mobile.png"), full_page=True)

            # Sheet Mobile (bonus container query & overflow check)
            m_page.goto(f"{BASE_URL}/#/sheet", wait_until="networkidle")
            m_page.wait_for_timeout(350)
            m_page.get_by_role("button", name="Thử ngay với bộ dữ liệu mẫu").click()
            m_page.wait_for_selector(".table-wrapper tbody tr", timeout=10000)
            m_page.wait_for_timeout(400)
            sheet_m_data = m_page.evaluate(
                DOM_AUDIT_JS,
                {"screenName": "Sheet (Mobile 390×844)", "checkSemanticRows": True, "checkTableWrapper": True, "checkNumVnd": True},
            )
            evaluate_dom_results(
                tracker,
                sheet_m_data,
                check_semantic_rows=False,  # avoid strict desktop contrast dup check? Actually keep False for border diff, overflow/wcag still run!
                check_table_wrapper=True,
                check_num_vnd=True,
            )
            m_page.screenshot(path=str(SCREENSHOT_DIR / "sheet-mobile.png"), full_page=True)

            # Bill Mobile
            m_page.goto(f"{BASE_URL}/#/bill", wait_until="networkidle")
            m_page.wait_for_timeout(350)
            m_page.get_by_role("button", name="Tạo 4 hóa đơn mẫu").click()
            m_page.wait_for_selector("text=Danh sách hóa đơn (4)", timeout=10000)
            m_page.wait_for_timeout(400)
            bill_m_data = m_page.evaluate(
                DOM_AUDIT_JS,
                {"screenName": "Bill (Mobile 390×844)", "checkSemanticRows": False, "checkTableWrapper": False, "checkNumVnd": True},
            )
            evaluate_dom_results(tracker, bill_m_data, check_num_vnd=True)
            m_page.screenshot(path=str(SCREENSHOT_DIR / "bill-mobile.png"), full_page=True)

            m_context.close()
            browser.close()

        # ===== NETWORK / ZERO-UPLOAD AUDIT =====
        http_reqs = [n for n in network_logs if n["url"].startswith("http://") or n["url"].startswith("https://")]
        external_reqs = [n for n in http_reqs if urlparse(n["url"]).hostname not in ("localhost", "127.0.0.1")]
        upload_reqs = [
            n for n in http_reqs
            if n["method"] not in ("GET", "HEAD", "OPTIONS") or n["post_data_size"] > 0
        ]
        tracker.add(
            "Zero-Upload Network",
            "0 external requests (incl. font CDN)",
            "PASS" if not external_reqs else "FAIL",
            f"total_requests={len(network_logs)}, http_local={len(http_reqs) - len(external_reqs)}, external={len(external_reqs)}",
            external_reqs[:10] if external_reqs else None,
        )
        tracker.add(
            "Zero-Upload Network",
            "0 POST/PUT/PATCH or payload uploads",
            "PASS" if not upload_reqs else "FAIL",
            f"upload_requests={len(upload_reqs)}",
            upload_reqs[:10] if upload_reqs else None,
        )

        # Console / Page errors
        tracker.add(
            "Runtime Errors",
            "Console errors",
            "PASS" if not console_errors else "FAIL",
            f"{len(console_errors)} console error(s)",
            console_errors[:10] if console_errors else None,
        )
        tracker.add(
            "Runtime Errors",
            "Uncaught page errors",
            "PASS" if not page_errors else "FAIL",
            f"{len(page_errors)} page error(s)",
            page_errors[:10] if page_errors else None,
        )

    finally:
        # Guarantee server termination even on failure
        try:
            os.killpg(os.getpgid(server_proc.pid), signal.SIGTERM)
            server_proc.wait(timeout=5)
        except Exception:
            try:
                os.killpg(os.getpgid(server_proc.pid), signal.SIGKILL)
            except Exception:
                pass

    summary = tracker.summary()
    report_payload = {
        "summary": summary,
        "results": tracker.results,
        "network_logs": network_logs,
        "console_errors": console_errors,
        "page_errors": page_errors,
    }
    REPORT_JSON_PATH.write_text(json.dumps(report_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n=== NOLAK QA FRONTEND SUMMARY ===")
    print(f"Total: {summary['total']} | PASS: {summary['pass']} | WARN: {summary['warn']} | FAIL: {summary['fail']}")
    print(f"Screenshots saved in: {SCREENSHOT_DIR}")
    print(f"Raw JSON report: {REPORT_JSON_PATH}")

    return 1 if summary["fail"] > 0 else 0


if __name__ == "__main__":
    sys.exit(run_audit())
