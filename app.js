/**
 * GORBA .ntd & LAWO .mo1 -> iCenter CSV & LED-Matrix Studio
 * Eigenständige Anwendungslogik (app.js)
 * Version: v2.0.1 (14.12.2026)
 *
 * Neu in v2.0.0:
 *  1. 1-Klick „Komplettpaket (.zip)“ (CSV 1 + CSV 2 + Linien-Telegramme + Mapping + Symbols/*.bmp + Info)
 *  2. Echter LED-Matrix-Live-Simulator mit Original-Fonts aus .ntd & .mo1, Wechselphasen, Lauftext & Block-Inspektor
 *  3. Automatische Befüllung & Bearbeitung von Spalte D (FAHRERKURZTEXT) und Spalte B (BASIS_VERSION)
 *  4. Auslesen unabhängiger Linien-Telegramme (L-Sektion in .ntd & FORM2 in .mo1) inkl. CSV-Export
 *  5. Stapel-Bearbeitung (Suchen/Ersetzen, Leere Seite/Front füllen, Tauschen, Smart GROSS->Normal, Reset)
 *  6. Automatische Qualitäts- & Plausibilitätsprüfung (Filter „Prüfen / Warnungen“ & Zeilen-Hinweise)
 *  7. 100 % Offline-fähig (USB-Stick-/Werkstatt-Modus ohne Internetzwang)
 *  8. Zusätzliche Dateiformate: Einzelne Font-/Symbol-Dateien (.f07-.f32, .s07-.s32, .fon) & iCenter-.csv Re-Import
 *  9. Bugfix: Checkbox „IBIS-Umlaute korrigieren“ (chkIbisUmlauts) & NTD Z/I-Header-Offsets abgesichert
 */

(() => {
  'use strict';

  // ============================================================
  // Zentrale Versionsverwaltung
  // ============================================================
  const APP_VERSION = 'v2.0.1';
  const APP_BUILD_DATE = '14.12.2026';

  const APP_CHANGELOG = [
    {
      version: 'v2.0.1',
      date: '14.12.2026',
      title: 'GORBA .ntd Vollständigkeits-Fix (Textblock-Attribute, BLD-Grenze & 7-Bit-Fonts)',
      changes: [
        'Fix für fehlende Zieltexte in .ntd-Dateien (z. B. Citaro.ntd): Alle Blöcke ohne Delete- (0x40) und Bitmap-Bit (0x20) werden unabhängig von Spacing-/Ausrichtungs-Bits in b3 vollständig als Text erkannt',
        'Exakte Binärgrenzen-Erkennung vor dem „File;BLD specification“-Footer inkl. Pascal-String-Validierung verhindert falsche +64-KB-Banksprünge bei Dateien mit langem ASCII-Footer',
        'Erweiterter GORBA-Font-Decoder: Unterstützt dynamische Zeichenanzahlen (z. B. 95 Zeichen bei 7-Bit-IBIS-Fonts wie _07X07~1, _16X06~1, _16X07~1) für originalgetreue LED-Simulation',
        'Linien-Abtrennung berücksichtigt bei vorangestellten Delete-Blöcken alle Phasen; Block-Inspektor zeigt zusätzlich Roh-Flags (Marker & b3) wie im NTD File Reader'
      ]
    },
    {
      version: 'v2.0.0',
      date: '10.12.2026',
      title: 'Komplettpaket-ZIP, LED-Matrix-Simulator, Stapel-Tools & Prüfroutine',
      changes: [
        '1-Klick „Komplettpaket (.zip)“: Bündelt CSV 1, CSV 2, Linien-Telegramme, Symbol-Mapping, Projekt-Info und alle Symbols/*.bmp in einem Archiv',
        'Echter LED-Matrix-Live-Simulator: Dekodiert die eingebetteten Original-Fonts aus .ntd und .mo1 inkl. Wechselphasen, Lauftext-Animation & NTD-Reader-Block-Inspektor',
        'Spalte D (FAHRERKURZTEXT) & Spalte B (BASIS_VERSION) automatisch generierbar (16/20 Zeichen für IBIS/Terminal) und pro Zeile editierbar',
        'Eigener Bereich & CSV-Export für unabhängige Linien-Telegramme (L-Sektion in .ntd und FORM2 in .mo1)',
        'Stapel-Tools: Suchen & Ersetzen (inkl. Regex), Leere Seite/Front füllen, Front ↔ Seite tauschen, Smart GROSS → Normal (schützt SBB/CFF/EPFL/EV1)',
        'Qualitätsprüfung („⚠ Prüfen“): Markiert einseitig leere Ziele, Überlängen, unkonvertierte IBIS-Zeichen und mögliche Rest-Linien im Text',
        'Zusätzliche Formate (.f07-.f32/.s07-.s32 LAWO-Fonts, .fon GORBA-Fonts & bestehende iCenter-.csv Dateien), 100 % Offline-Modus & chkIbisUmlauts-Bugfix'
      ]
    },
    {
      version: 'v1.6.3',
      date: '10.12.2026',
      title: 'Verbesserte Linien-Abtrennung (auch aus kombinierten Zieltexten)',
      changes: [
        'Trennt Linien-Präfixe auch aus kombinierten Einzeltexten ab (z. B. "EV1 LAUSANNE" → Linie "EV1", Ziel "LAUSANNE")',
        'Vertikal zentrierte kleine Linienblöcke (y > 4 in linker Spalte) und Abgleich mit kleiner Linienanzeige (Adr. 3)'
      ]
    },
    {
      version: 'v1.6.2',
      date: '10.12.2026',
      title: 'GORBA .ntd Kompatibilitäts-Fix (Citaro.ntd, Lauftexte & Linien)',
      changes: [
        'Sichere 16/24-Bit-Adressberechnung & Unterstützung für GORBA-Lauftexte (Marker 0x80 inkl. Hex-Breitenpräfix)',
        'Ältere Font-Header (_07X07~1, _16X06~1) werden zuverlässig erkannt'
      ]
    },
    {
      version: 'v1.6.0',
      date: '10.12.2026',
      title: 'LAWO .mo1 Font-Symbole (FORM8) & Excel Alternate (Alt+Enter)',
      changes: [
        'Vollständiger FORM8-Decoder liest Symbole direkt aus LAWO .mo1 Symbol-Fonts (z. B. BASLASYM.F24)',
        'Alternate-Modus (Zeilenumbruch \\n in "..." wie Excel Alt+Enter) als Standard für Wechseltexte'
      ]
    },
    {
      version: 'v1.5.0',
      date: '10.12.2026',
      title: 'LAWO .mo1 Auto-Erkennung & CP850-Umlaute',
      changes: [
        'LAWO .mo1 Parser (FORM0 Ziele, FORM2 Linien, FORM6 Anzeigen & Maße) mit CP850-Dekodierung'
      ]
    },
    {
      version: 'v1.0.0 – v1.4.0',
      date: '09.–10.12.2026',
      title: 'Basis-Parser, 1-Bit BMP/ZIP-Export, Periodic-Ziele & Versionierung',
      changes: [
        'GORBA Alpha-NT (.ntd) Parser, Periodic-/Delete-Blöcke, Anzeigengrößen, 1-Bit BMP-Export & Changelog'
      ]
    }
  ];

  // Geschützte ÖV- & Orts-Abkürzungen für „GROSS -> Normal (Smart)“
  const PROTECTED_ACRONYMS = new Set([
    'SBB', 'CFF', 'FFS', 'HB', 'BLT', 'BVB', 'ZVV', 'VBZ', 'VBSG', 'SOB', 'TPG', 'TL',
    'MBC', 'TPF', 'TMR', 'TRAVYS', 'EPFL', 'ETH', 'ETHZ', 'UNIL', 'SIV', 'UCV',
    'FJM', 'P+R', 'PR', 'ZI', 'ZA', 'EV', 'SCO', 'SCOL', 'MIL', 'TGV', 'ICE',
    'IC', 'IR', 'RE', 'RB', 'TER', 'RER', 'CHUV', 'HUG', 'DB', 'OBB', 'ÖBB', 'WC', 'AG', 'SA'
  ]);

  const LOWERCASE_PARTICLES = new Set([
    'de', 'du', 'des', 'la', 'le', 'les', 'au', 'aux', 'en', 'sur', 'sous', 'chez', 'près', 'lès',
    'via', 'am', 'im', 'an', 'in', 'ob', 'der', 'die', 'das', 'und', 'bei', 'von', 'zu', 'zum', 'zur'
  ]);

  // Vollständiger eingebauter 5×7 Fallback-Pixelfont (inkl. Kleinbuchstaben & DE/FR-Umlauten)
  const BUILTIN_5X7 = {
    32:[0,0,0,0,0,0,0], 33:[4,4,4,4,0,4,0], 34:[10,10,0,0,0,0,0], 35:[10,31,10,10,31,10,0],
    36:[4,15,20,14,5,30,4], 37:[24,25,2,4,8,19,3], 38:[12,18,20,8,21,18,13], 39:[4,4,0,0,0,0,0],
    40:[2,4,8,8,8,4,2], 41:[8,4,2,2,2,4,8], 42:[0,4,21,14,21,4,0], 43:[0,4,4,31,4,4,0],
    44:[0,0,0,0,0,4,8], 45:[0,0,0,31,0,0,0], 46:[0,0,0,0,0,6,6], 47:[1,2,4,8,16,0,0],
    48:[14,17,19,21,25,17,14], 49:[4,12,4,4,4,4,14], 50:[14,17,1,6,8,16,31],
    51:[31,2,4,6,1,17,14], 52:[2,6,10,18,31,2,2], 53:[31,16,30,1,1,17,14],
    54:[6,8,16,30,17,17,14], 55:[31,1,2,4,8,8,8], 56:[14,17,17,14,17,17,14],
    57:[14,17,17,15,1,2,12], 58:[0,6,6,0,6,6,0], 59:[0,6,6,0,6,4,8],
    60:[2,4,8,16,8,4,2], 61:[0,0,31,0,31,0,0], 62:[8,4,2,1,2,4,8], 63:[14,17,1,2,4,0,4],
    64:[14,17,23,21,23,16,14],
    65:[14,17,17,31,17,17,17], 66:[30,17,17,30,17,17,30], 67:[14,17,16,16,16,17,14],
    68:[28,18,17,17,17,18,28], 69:[31,16,16,30,16,16,31], 70:[31,16,16,30,16,16,16],
    71:[14,17,16,23,17,17,15], 72:[17,17,17,31,17,17,17], 73:[14,4,4,4,4,4,14],
    74:[7,2,2,2,2,18,12], 75:[17,18,20,24,20,18,17], 76:[16,16,16,16,16,16,31],
    77:[17,27,21,21,17,17,17], 78:[17,25,21,19,17,17,17], 79:[14,17,17,17,17,17,14],
    80:[30,17,17,30,16,16,16], 81:[14,17,17,17,21,18,13], 82:[30,17,17,30,20,18,17],
    83:[15,16,16,14,1,1,30], 84:[31,4,4,4,4,4,4], 85:[17,17,17,17,17,17,14],
    86:[17,17,17,17,17,10,4], 87:[17,17,17,21,21,27,17], 88:[17,17,10,4,10,17,17],
    89:[17,17,10,4,4,4,4], 90:[31,1,2,4,8,16,31],
    91:[14,8,8,8,8,8,14], 92:[16,8,4,2,1,0,0], 93:[14,2,2,2,2,2,14], 94:[4,10,17,0,0,0,0],
    95:[0,0,0,0,0,0,31],
    97:[0,0,14,1,15,17,15], 98:[16,16,30,17,17,17,30], 99:[0,0,14,17,16,17,14],
    100:[1,1,15,17,17,17,15], 101:[0,0,14,17,31,16,14], 102:[6,8,8,28,8,8,8],
    103:[0,0,15,17,15,1,14], 104:[16,16,30,17,17,17,17], 105:[4,0,12,4,4,4,14],
    106:[2,0,6,2,2,18,12], 107:[16,16,18,20,24,20,18], 108:[12,4,4,4,4,4,14],
    109:[0,0,26,21,21,21,17], 110:[0,0,30,17,17,17,17], 111:[0,0,14,17,17,17,14],
    112:[0,0,30,17,30,16,16], 113:[0,0,15,17,15,1,1], 114:[0,0,22,25,16,16,16],
    115:[0,0,15,16,14,1,30], 116:[8,8,28,8,8,9,6], 117:[0,0,17,17,17,17,15],
    118:[0,0,17,17,17,10,4], 119:[0,0,17,17,21,21,10], 120:[0,0,17,10,4,10,17],
    121:[0,0,17,17,15,1,14], 122:[0,0,31,2,4,8,31],
    // Umlaute & Akzente (DE / FR)
    192:[8,4,14,17,31,17,17], 194:[4,10,14,17,31,17,17], 196:[10,0,14,17,31,17,17],
    199:[14,17,16,16,17,14,4], 200:[8,4,31,16,30,16,31], 201:[2,4,31,16,30,16,31],
    202:[4,10,31,16,30,16,31], 203:[10,0,31,16,30,16,31], 206:[4,10,14,4,4,4,14],
    212:[4,10,14,17,17,17,14], 214:[10,0,14,17,17,17,14], 217:[8,4,17,17,17,17,14],
    219:[4,10,17,17,17,17,14], 220:[10,0,17,17,17,17,14], 223:[12,18,18,28,18,18,28],
    224:[8,4,14,1,15,17,15], 226:[4,10,14,1,15,17,15], 228:[10,0,14,1,15,17,15],
    231:[0,14,16,16,14,4,8], 232:[8,4,14,17,31,16,14], 233:[2,4,14,17,31,16,14],
    234:[4,10,14,17,31,16,14], 235:[10,0,14,17,31,16,14], 238:[4,10,12,4,4,4,14],
    239:[10,0,12,4,4,4,14], 244:[4,10,14,17,17,17,14], 246:[10,0,14,17,17,17,14],
    249:[8,4,17,17,17,17,15], 251:[4,10,17,17,17,17,15], 252:[10,0,17,17,17,17,15]
  };

  function initApp() {
    // ============================================================
    // 0. Decoder, Zeichensatztabellen & Anwendungszustand
    // ============================================================
    let dec1252;
    try {
      dec1252 = new TextDecoder('windows-1252');
    } catch (_) {
      dec1252 = new TextDecoder('iso-8859-1');
    }

    const IBIS_UMLAUT_MAP = {
      '{': 'ä', '|': 'ö', '}': 'ü', '~': 'ß',
      '[': 'Ä', '\\': 'Ö', ']': 'Ü'
    };

    const WIN1252_EXTRA = {
      0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
      0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
      0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
      0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
      0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
      0x017E: 0x9E, 0x0178: 0x9F
    };

    const CP850_HIGH = [
      'Ç','ü','é','â','ä','à','å','ç','ê','ë','è','ï','î','ì','Ä','Å',
      'É','æ','Æ','ô','ö','ò','û','ù','ÿ','Ö','Ü','ø','£','Ø','×','ƒ',
      'á','í','ó','ú','ñ','Ñ','ª','º','¿','®','¬','½','¼','¡','«','»',
      '░','▒','▓','│','┤','Á','Â','À','©','╣','║','╗','╝','¢','¥','┐',
      '└','┴','┬','├','─','┼','ã','Ã','╚','╔','╩','╦','╠','═','╬','¤',
      'ð','Ð','Ê','Ë','È','ı','Í','Î','Ï','┘','┌','█','▄','¦','Ì','▀',
      'Ó','ß','Ô','Ò','õ','Õ','µ','þ','Þ','Ú','Û','Ù','ý','Ý','¯','´',
      '\u00AD','±','‗','¾','¶','§','÷','¸','°','¨','·','¹','³','²','■','\u00A0'
    ];

    const CP850_REVERSE = new Map();
    for (let i = 0; i < 128; i++) CP850_REVERSE.set(String.fromCharCode(i), i);
    for (let i = 0; i < CP850_HIGH.length; i++) {
      if (!CP850_REVERSE.has(CP850_HIGH[i])) CP850_REVERSE.set(CP850_HIGH[i], 0x80 + i);
    }

    function decodeCp850(bytes) {
      let out = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        out += b < 0x80 ? String.fromCharCode(b) : (CP850_HIGH[b - 0x80] || '');
      }
      return out;
    }

    function charToWin1252Byte(ch) {
      const cp = ch.charCodeAt(0);
      if (cp <= 0xFF) return cp;
      return WIN1252_EXTRA[cp] || 0x3F;
    }

    const state = {
      fileName: '',
      parsed: null,
      rows: [],
      lineTelegrams: [],
      lineTelegramsOpen: false,
      symbols: [],
      symbolNames: {},
      symbolsOpen: true,
      filter: 'all',
      search: '',
      showRaw: false,
      showBulk: false,
      led: {
        open: false,
        znr: null,
        playing: true,
        phaseTick: 0,
        scrollTick: 0,
        hasActiveScroll: false,
        maxPhases: 1,
        timerId: null,
        lastPhaseSwitch: 0
      }
    };

    const $ = id => document.getElementById(id);

    // ============================================================
    // 1. Versionierung & Allgemeine Hilfsfunktionen
    // ============================================================
    function renderVersionInfo() {
      document.title = `NTD & MO1 → iCenter CSV & LED Studio — ${APP_VERSION}`;
      const headerEl = $('headerVersionText');
      if (headerEl) headerEl.textContent = APP_VERSION;
      const footerEl = $('footerVersionText');
      if (footerEl) footerEl.textContent = `Version ${APP_VERSION} (${APP_BUILD_DATE})`;
      const modalVer = $('modalCurrentVersion');
      if (modalVer) modalVer.textContent = APP_VERSION;
      const modalDate = $('modalBuildDate');
      if (modalDate) modalDate.textContent = `Stand: ${APP_BUILD_DATE}`;

      const listEl = $('changelogList');
      if (listEl) {
        listEl.innerHTML = APP_CHANGELOG.map((item, idx) => {
          const isCurrent = idx === 0;
          const badgeCls = isCurrent
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
            : 'bg-slate-800 text-slate-300 border-slate-700';
          const bullets = item.changes
            .map(c => `<li class="text-xs sm:text-sm text-slate-300 leading-relaxed">${escHtml(c)}</li>`)
            .join('');
          return `
            <div class="bg-slate-950/70 border ${isCurrent ? 'border-emerald-500/30' : 'border-slate-800'} rounded-xl p-3.5 flex flex-col gap-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-full border ${badgeCls}">${escHtml(item.version)}</span>
                  <span class="text-xs sm:text-sm font-semibold text-white">${escHtml(item.title)}</span>
                  ${isCurrent ? '<span class="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Aktuell</span>' : ''}
                </div>
                <span class="font-mono text-[11px] text-slate-500">${escHtml(item.date)}</span>
              </div>
              <ul class="list-disc pl-5 flex flex-col gap-1">${bullets}</ul>
            </div>
          `;
        }).join('');
      }
    }

    function openVersionModal() { $('versionModal')?.classList.remove('hidden'); }
    function closeVersionModal() { $('versionModal')?.classList.add('hidden'); }

    function showToast(msg) {
      const el = $('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('opacity-0', 'translate-y-2');
      el.classList.add('opacity-100', 'translate-y-0');
      clearTimeout(el._timer);
      el._timer = setTimeout(() => {
        el.classList.remove('opacity-100', 'translate-y-0');
        el.classList.add('opacity-0', 'translate-y-2');
      }, 3000);
    }

    function showError(msg) {
      const txt = $('errorMsg');
      if (txt) txt.textContent = msg;
      $('errorBox')?.classList.remove('hidden');
    }

    function hideError() { $('errorBox')?.classList.add('hidden'); }

    function escHtml(s) {
      return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    async function copyToClipboard(text, successMsg) {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast(successMsg);
      } catch (err) {
        console.error(err);
        showError('Konnte nicht in die Zwischenablage kopieren.');
      }
    }

    function triggerBlobDownload(blob, fileName) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    }

    function convertIbisUmlauts(text) {
      if (!text) return '';
      return text.replace(/[{|}~\[\\\]]/g, ch => IBIS_UMLAUT_MAP[ch] || ch);
    }

    function normalizeBmpFileName(rawName, symId) {
      let name = String(rawName ?? '').trim();
      name = name.replace(/^symbols[\\/]/i, '');
      name = name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
      if (!name) name = `Sym${String(symId).padStart(2, '0')}.bmp`;
      if (!/\.bmp$/i.test(name)) name += '.bmp';
      return name;
    }

    function getEffectiveBmpName(sym) {
      return normalizeBmpFileName(sym.fileName, sym.id);
    }

    function getCleanBaseName() {
      return (state.fileName || 'export').replace(/\.(ntd|mo1|fon|f\d\d|s\d\d|csv)$/i, '');
    }

    // ============================================================
    // 2a. GORBA Alpha-NT (.ntd & .fon) Parser inkl. Font-Glyphen-Decoder
    // ============================================================
    function readU24LE(bytes, off) {
      return bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16);
    }

    function readPascalString(bytes, addr) {
      if (addr < 0 || addr >= bytes.length) return '';
      const len = bytes[addr];
      if (addr + 1 + len > bytes.length) return '';
      return dec1252.decode(bytes.subarray(addr + 1, addr + 1 + len));
    }

    function decodeBitmap(bytes, addr) {
      if (addr < 0 || addr + 2 >= bytes.length) return null;
      const width = bytes[addr];
      const height = bytes[addr + 1];
      if (width < 1 || width > 255 || height < 1 || height > 64) return null;

      const bytesPerRow = Math.ceil(width / 8);
      const totalBytes = bytesPerRow * height;
      if (addr + 2 + totalBytes > bytes.length) return null;

      return {
        width,
        height,
        bytesPerRow,
        data: bytes.slice(addr + 2, addr + 2 + totalBytes)
      };
    }

    function parseBldSpec(bytes) {
      const meta = { vehicle: '', prog: '', date: '', db: '', signNames: {} };
      const fullText = dec1252.decode(bytes);
      const idx = fullText.indexOf('File;BLD specification');
      if (idx !== -1) {
        const lines = fullText.slice(idx).split(/\r?\n/);
        for (const line of lines) {
          if (!line) continue;
          const p = line.split(';');
          if (p[0] === 'Vehicle' && p[1] && p[1] !== 'Config' && !p[1].toUpperCase().endsWith('.FON')) {
            meta.vehicle = p[1].trim();
          } else if (p[0] === 'Prog' && p[1]) {
            meta.prog = p[1].trim();
          } else if (p[0] === 'Creation Date' && p[1]) {
            meta.date = p[1].trim();
          } else if (p[0] === 'DB' && p[1]) {
            meta.db = p[1].trim();
          } else if (p[0] === 'Sign' && p[1] && p[2]) {
            const addr = parseInt(p[2], 10);
            if (!Number.isNaN(addr) && !meta.signNames[addr]) {
              meta.signNames[addr] = p[1].trim();
            }
          }
        }
      }

      const footerIdx = fullText.lastIndexOf('GORBA AG');
      if (footerIdx !== -1) {
        const parts = fullText.slice(footerIdx).split(';');
        if (!meta.date && parts[2]) meta.date = parts[2].trim();
        if (!meta.prog && parts[5]) meta.prog = `Alpha-NT ${parts[5].trim()}`;
      }
      return meta;
    }

    /**
     * Selbstverifizierender Decoder für GORBA .ntd & .fon Pixelfonts.
     * Erkennt automatisch Header-Zusatzbytes, Proportional-Präfixbytes und Bytes-pro-Zeile (1/2)
     * durch exakten Abgleich der Font-Spanne und Signatur-Prüfung auf Leerzeichen, '!' und 'H'.
     */
    function decodeGorbaFontBinary(bytes, fOff, maxEndOff, exactNextFont) {
      if (fOff + 12 > maxEndOff) return null;
      const height = bytes[fOff + 2];
      if (height < 5 || height > 64) return null;

      const nameSlice = bytes.subarray(fOff + 3, fOff + 11);
      let printable = 0;
      for (let k = 0; k < nameSlice.length; k++) {
        if (nameSlice[k] >= 0x20 && nameSlice[k] <= 0x7E) printable++;
      }
      if (printable < 4) return null;

      const name = dec1252.decode(nameSlice).trim();
      const lastCharByte = bytes[fOff + 11];
      const declaredChars = (lastCharByte >= 0x5F && lastCharByte <= 0xFF)
        ? (lastCharByte - 0x20 + 1)
        : 224;

      const dimMatch = name.match(/(\d{2})X(\d{2})/i);
      const nominalWidth = dimMatch ? parseInt(dimMatch[2], 10) : Math.max(4, Math.round(height * 0.5));
      const isProportionalName = /U\d?$/i.test(name);
      const avail = maxEndOff - fOff;

      const countBits = v => {
        let c = 0;
        let n = v;
        while (n) { c += n & 1; n >>>= 1; }
        return c;
      };

      const scoreCandidate = (hdrExtra, prefixBytes, bpr, numChars) => {
        const stride = prefixBytes + height * bpr;
        const start = fOff + 12 + hdrExtra;
        if (start + stride * Math.min(numChars, 60) > maxEndOff) return -999;

        let score = 0;
        // 1. Leerzeichen (Index 0 = 0x20) muss 0 gesetzte Pixel haben
        const spOff = start + prefixBytes;
        let spLit = 0;
        for (let r = 0; r < height * bpr; r++) spLit += bytes[spOff + r];
        if (spLit === 0) score += 40;
        else return -500;

        // 2. '!' (Index 1 = 0x21): oben Pixel, unten Lücke, ganz unten Punkt
        const exOff = start + stride + prefixBytes;
        const rowLit = [];
        for (let y = 0; y < height; y++) {
          let v = 0;
          for (let b = 0; b < bpr; b++) v |= bytes[exOff + y * bpr + b];
          rowLit.push(v);
        }
        const topHas = rowLit.slice(0, Math.ceil(height * 0.55)).some(v => v > 0);
        const tail = rowLit.slice(Math.floor(height * 0.5));
        let hasGapThenDot = false;
        let seenZero = false;
        for (const v of tail) {
          if (v === 0) seenZero = true;
          else if (seenZero && v > 0) hasGapThenDot = true;
        }
        if (topHas) score += 20;
        if (hasGapThenDot) score += 45;

        // 3. 'H' (Index 40 = 0x48): Säulen oben/unten und Querstrich in der Mitte
        const hOff = start + 40 * stride + prefixBytes;
        if (hOff + height * bpr <= maxEndOff) {
          const rowBits = [];
          for (let y = 0; y < height; y++) {
            let bits = 0;
            for (let b = 0; b < bpr; b++) bits += countBits(bytes[hOff + y * bpr + b]);
            rowBits.push(bits);
          }
          const topActive = rowBits.find(b => b > 0) || 0;
          const midMax = Math.max(...rowBits.slice(Math.floor(height * 0.25), Math.ceil(height * 0.75)));
          if (topActive >= 2 && midMax > topActive) score += 35;
        }

        if (exactNextFont) {
          const exactRem = avail - (12 + hdrExtra + stride * numChars);
          if (exactRem === 0) score += 80;
          else if (Math.abs(exactRem) <= 2) score += 30;
        }
        if (nominalWidth > 8 && bpr >= 2) score += 10;
        if (nominalWidth <= 8 && bpr === 1) score += 5;
        return score;
      };

      let best = null;
      const baseCounts = [...new Set([declaredChars, 224, 223, 128, 96, 95])].filter(n => n >= 64);
      for (const bpr of [1, 2]) {
        for (const prefixBytes of [0, 1, 2]) {
          for (const hdrExtra of [0, 1, 2, 3, 4]) {
            const stride = prefixBytes + height * bpr;
            const bodyAvail = avail - (12 + hdrExtra);
            if (bodyAvail < stride * 64) continue;

            const candidateCounts = new Set(baseCounts);
            if (exactNextFont) {
              const implied = Math.floor(bodyAvail / stride);
              if (implied >= 64 && implied <= 225) candidateCounts.add(implied);
            }

            for (const numChars of candidateCounts) {
              if (stride * numChars > bodyAvail) continue;
              if (exactNextFont && (bodyAvail - stride * numChars) > 16) continue;
              const sc = scoreCandidate(hdrExtra, prefixBytes, bpr, numChars);
              if (!best || sc > best.score) {
                best = { score: sc, hdrExtra, prefixBytes, bpr, numChars, stride };
              }
            }
          }
        }
      }

      const glyphs = new Map();
      if (!best || best.score < 35) {
        return { name, height, nominalWidth, glyphs };
      }

      const start = fOff + 12 + best.hdrExtra;
      const maxChars = Math.min(best.numChars, Math.floor((maxEndOff - start) / best.stride));

      for (let idx = 0; idx < maxChars; idx++) {
        const charCode = 0x20 + idx;
        const gOff = start + idx * best.stride;
        const bmpStart = gOff + best.prefixBytes;
        const data = bytes.slice(bmpStart, bmpStart + height * best.bpr);

        let maxX = -1;
        let hasLit = false;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < best.bpr * 8; x++) {
            const bit = (data[y * best.bpr + (x >> 3)] >> (7 - (x & 7))) & 1;
            if (bit) {
              hasLit = true;
              if (x > maxX) maxX = x;
            }
          }
        }

        let propW = 0;
        if (best.prefixBytes >= 1) {
          const candW = bytes[gOff + best.prefixBytes - 1] & 0x1F;
          if (candW >= 1 && candW <= 24) propW = candW;
        }

        let width;
        if (charCode === 0x20 || !hasLit) {
          width = propW >= 2 ? propW : Math.max(3, Math.round(nominalWidth * 0.6));
        } else if (isProportionalName && propW >= maxX + 1) {
          width = propW;
        } else {
          width = Math.max(1, maxX + 1);
        }

        glyphs.set(charCode, {
          charCode,
          width,
          advance: width + 1,
          hasLit,
          bmp: {
            width: Math.max(width, maxX + 1, 1),
            height,
            bytesPerRow: best.bpr,
            data
          }
        });
      }

      return { name, height, nominalWidth, glyphs };
    }

    function parseFontTable(bytes, cOffset) {
      const fonts = {};
      if (!cOffset || cOffset >= bytes.length) return fonts;

      const entries = [];
      for (let i = 0; i < 16; i++) {
        const entryOff = cOffset + i * 3;
        if (entryOff + 3 > bytes.length) break;
        const fOff = readU24LE(bytes, entryOff);
        if (fOff < 0xC0 || fOff >= cOffset || fOff + 12 > bytes.length) break;
        const height = bytes[fOff + 2];
        if (height < 5 || height > 64) break;

        const nameSlice = bytes.subarray(fOff + 3, fOff + 11);
        let printableCount = 0;
        for (let k = 0; k < nameSlice.length; k++) {
          if (nameSlice[k] >= 0x20 && nameSlice[k] <= 0x7E) printableCount++;
        }
        if (printableCount < 4) break;
        entries.push({ index: i, fOff });
      }

      const sorted = [...entries].sort((a, b) => a.fOff - b.fOff);
      for (let s = 0; s < sorted.length; s++) {
        const cur = sorted[s];
        const hasExactNext = s + 1 < sorted.length;
        const maxEnd = hasExactNext ? sorted[s + 1].fOff : cOffset;
        const decoded = decodeGorbaFontBinary(bytes, cur.fOff, maxEnd, hasExactNext);
        if (decoded) {
          fonts[cur.index] = {
            index: cur.index,
            name: decoded.name,
            height: decoded.height,
            nominalWidth: decoded.nominalWidth,
            glyphs: decoded.glyphs
          };
        }
      }
      return fonts;
    }

    function cleanScrollPrefix(rawText, bMarker) {
      if (!rawText) return '';
      if ((bMarker & 0xC0) === 0x80 && rawText.length > 2) {
        if (/^[0-9A-Fa-f]{2}/.test(rawText)) {
          const rest = rawText.slice(2);
          if (/^[A-Za-zÀ-ÿ\s"'(\-]/.test(rest)) {
            return rest;
          }
        }
      }
      return rawText;
    }

    function findNtdBinaryLimit(bytes) {
      // Ermittelt den Beginn des ASCII-Footers ("File;BLD"), damit dieser nicht zur 64-KB-EPROM-Grenze zählt
      const sig = [0x46, 0x69, 0x6C, 0x65, 0x3B, 0x42, 0x4C, 0x44];
      for (let i = 0xC4; i <= bytes.length - sig.length; i++) {
        if (bytes[i] === 0x46 && bytes[i + 1] === 0x69 && bytes[i + 5] === 0x42) {
          let match = true;
          for (let k = 0; k < sig.length; k++) {
            if (bytes[i + k] !== sig[k]) {
              match = false;
              break;
            }
          }
          if (match) return i;
        }
      }
      return bytes.length;
    }

    function isValidNtdPascalString(bytes, addr, binaryLimit) {
      if (addr < 0xC0 || addr >= binaryLimit) return false;
      const len = bytes[addr];
      if (len < 1 || len > 254 || addr + 1 + len > binaryLimit) return false;
      for (let k = 1; k <= len; k++) {
        const ch = bytes[addr + k];
        if (ch < 0x20 || ch === 0x7F) return false;
      }
      return true;
    }

    function resolveNtdTextAddr(bytes, addr16, bankAddr, binaryLimit) {
      if (binaryLimit > 0x10000 && bankAddr !== addr16 && bankAddr >= 0xC0 && bankAddr < binaryLimit) {
        if (isValidNtdPascalString(bytes, bankAddr, binaryLimit)) {
          return bankAddr;
        }
      }
      if (isValidNtdPascalString(bytes, addr16, binaryLimit)) {
        return addr16;
      }
      return -1;
    }

    function parseZSection(bytes, startOff, maxOff, binaryLimitArg) {
      const records = new Map();
      if (!startOff || startOff >= maxOff) return records;
      const binaryLimit = binaryLimitArg || findNtdBinaryLimit(bytes);
      let pos = startOff;

      while (pos + 4 <= maxOff) {
        const marker = bytes[pos];
        if (marker === 0xFF && bytes[pos + 1] === 0xFF) break;
        if ((marker & 0xC0) === 0) break;

        const isPeriodic = (marker & 0x20) !== 0;
        const znr = (bytes[pos + 1] << 8) | bytes[pos + 2];
        const count = bytes[pos + 3];
        pos += 4;

        const blocks = [];
        for (let i = 0; i < count; i++) {
          if (pos + 7 > maxOff) break;

          const bMarker = bytes[pos];
          const ptrLo = bytes[pos + 1];
          const ptrHi = bytes[pos + 2];
          const b3 = bytes[pos + 3];
          const b4 = bytes[pos + 4];
          const x = bytes[pos + 5];
          const y = bytes[pos + 6];
          pos += 7;

          const addr16 = (ptrHi << 8) | ptrLo;
          const bankAddr = ((b3 & 0x07) << 16) | addr16;

          const fontIdx = b4 >> 4;
          const flags = b4 & 0x0F;

          const isScroll = (bMarker & 0xC0) === 0x80;
          const isDelete = !isScroll && (b3 & 0x40) !== 0;
          const isBmp = !isScroll && !isDelete && (b3 & 0x20) !== 0;
          // Alle Blöcke ohne Delete- (0x40) und Bitmap-Bit (0x20) sind in GORBA .ntd Textblöcke (unabhängig von Spacing-/Ausrichtungs-Bits in b3)
          const isText = isScroll || (!isDelete && !isBmp);

          if (isText) {
            const textAddr = resolveNtdTextAddr(bytes, addr16, bankAddr, binaryLimit);
            if (textAddr === -1) continue;
            const rawStr = readPascalString(bytes, textAddr);
            const text = cleanScrollPrefix(rawStr, bMarker);
            blocks.push({
              type: 'text',
              marker: bMarker,
              b3,
              addr: textAddr,
              isScroll,
              text,
              fontIdx,
              flags,
              x,
              y
            });
          } else if (isBmp) {
            const bmpAddr = (binaryLimit > 0x10000 && bankAddr >= 0xC0 && bankAddr < binaryLimit)
              ? bankAddr
              : addr16;
            blocks.push({
              type: 'bmp',
              marker: bMarker,
              b3,
              addr: bmpAddr,
              bmp: decodeBitmap(bytes, bmpAddr),
              fontIdx,
              flags,
              x,
              y
            });
          } else if (isDelete) {
            blocks.push({
              type: 'delete',
              marker: bMarker,
              b3,
              x1: ptrLo,
              x2: ptrHi,
              y1: b4,
              y2: x
            });
          }
        }

        if (!records.has(znr)) {
          records.set(znr, { isPeriodic, marker, blocks });
        }
      }
      return records;
    }

    function parseSignInfo(bytes, iOff) {
      if (!iOff || iOff + 3 > bytes.length) {
        return { width: 0, height: 0, typeByte: 0 };
      }
      const width = bytes[iOff];
      const b1 = bytes[iOff + 1];
      const b2 = bytes[iOff + 2];
      let height = b1;
      let typeByte = b2;
      if ((b1 < 7 || b1 > 64) && b2 >= 7 && b2 <= 64) {
        height = b2;
        typeByte = b1;
      }
      return { width, height, typeByte };
    }

    function parseNtd(arrayBuffer) {
      const bytes = new Uint8Array(arrayBuffer);
      if (bytes.length < 0xC4 || bytes[0] !== 0x52) {
        throw new Error('Ungültiger NTD-Header (erwartet Kennung "R" an Position 0).');
      }

      const cOffset = bytes[4] === 0x43 ? readU24LE(bytes, 5) : 0;
      const meta = parseBldSpec(bytes);
      const fonts = parseFontTable(bytes, cOffset);

      const binaryLimit = findNtdBinaryLimit(bytes);
      const signs = [];
      const boundarySet = new Set([binaryLimit, bytes.length]);
      if (cOffset > 0 && cOffset < bytes.length) boundarySet.add(cOffset);

      // Korrekte 12-Byte-Einträge pro Adresse: L (+0), Z (+4), I (+8)
      for (let addr = 1; addr <= 15; addr++) {
        const base = 8 + (addr - 1) * 12;
        if (base + 12 > bytes.length) break;
        const lOff = bytes[base] === 0x4C ? readU24LE(bytes, base + 1) : 0;
        const zOff = bytes[base + 4] === 0x5A ? readU24LE(bytes, base + 5) : 0;
        const iOff = bytes[base + 8] === 0x49 ? readU24LE(bytes, base + 9) : 0;

        if (lOff > 0 && lOff < bytes.length) boundarySet.add(lOff);
        if (zOff > 0 && zOff < bytes.length) boundarySet.add(zOff);
        if (iOff > 0 && iOff < bytes.length) boundarySet.add(iOff);

        if ((zOff > 0 && zOff < bytes.length) || (lOff > 0 && lOff < bytes.length)) {
          const info = parseSignInfo(bytes, iOff);
          signs.push({
            addr,
            name: meta.signNames[addr] || `Adresse ${addr}`,
            width: info.width,
            height: info.height,
            typeByte: info.typeByte,
            lOff,
            zOff,
            iOff,
            records: new Map(),
            lineRecords: new Map()
          });
        }
      }

      if (signs.length === 0) {
        throw new Error('In dieser .ntd Datei wurden keine Anzeigedaten gefunden.');
      }

      const sortedBounds = [...boundarySet].sort((a, b) => a - b);
      const nextBoundAfter = off => {
        for (const b of sortedBounds) {
          if (b > off) return b;
        }
        return bytes.length;
      };

      for (const s of signs) {
        if (s.zOff > 0) s.records = parseZSection(bytes, s.zOff, nextBoundAfter(s.zOff), binaryLimit);
        if (s.lOff > 0) s.lineRecords = parseZSection(bytes, s.lOff, nextBoundAfter(s.lOff), binaryLimit);
      }

      return { format: 'NTD', meta, fonts, signs };
    }

    function parseGorbaFon(arrayBuffer, fileName) {
      const bytes = new Uint8Array(arrayBuffer);
      let bestDecoded = null;
      for (let off = 0; off <= Math.min(64, bytes.length - 40); off++) {
        const cand = decodeGorbaFontBinary(bytes, off, bytes.length, false);
        if (cand && cand.glyphs && cand.glyphs.size > 0) {
          if (!bestDecoded || cand.glyphs.size > bestDecoded.glyphs.size) {
            bestDecoded = cand;
          }
        }
      }
      if (!bestDecoded || bestDecoded.glyphs.size === 0) {
        throw new Error('GORBA Font-Datei (.fon) konnte nicht dekodiert werden.');
      }

      const fontObj = {
        index: 0,
        name: bestDecoded.name || fileName,
        height: bestDecoded.height,
        nominalWidth: bestDecoded.nominalWidth,
        glyphs: bestDecoded.glyphs
      };

      const records = new Map();
      const samples = [
        [1, 'ABCDEFGHIJKLM'],
        [2, 'NOPQRSTUVWXYZ'],
        [3, 'abcdefghijklm'],
        [4, '0123456789 SBB/CFF']
      ];
      for (const [znr, txt] of samples) {
        records.set(znr, {
          isPeriodic: false,
          blocks: [{ type: 'text', text: txt, fontIdx: 0, x: 2, y: 1 }]
        });
      }

      const fontSymbols = [];
      let order = 0;
      for (const [code, g] of bestDecoded.glyphs.entries()) {
        if (!g.hasLit) continue;
        const addr = 0x200000 + code;
        fontSymbols.push({
          addr,
          bmp: g.bmp,
          label: code >= 0x21 && code <= 0x7E ? `Zeichen_${String.fromCharCode(code)}` : `Hex_${code.toString(16).toUpperCase()}`,
          fontName: fontObj.name,
          charCode: code,
          charText: dec1252.decode(new Uint8Array([code]))
        });
        order++;
      }

      const signHeight = Math.max(16, bestDecoded.height + 2);
      return {
        format: 'FON',
        meta: {
          vehicle: '',
          prog: `GORBA Pixelfont (${fontObj.name})`,
          date: '',
          db: `${order} aktive Zeichen`,
          signNames: { 1: `Font-Vorschau ${fontObj.name}` }
        },
        fonts: { 0: fontObj },
        signs: [{
          addr: 1,
          name: `Font-Vorschau (${fontObj.name})`,
          width: 160,
          height: signHeight,
          typeByte: 0,
          records,
          lineRecords: new Map()
        }],
        mo1SymbolGlyphs: fontSymbols
      };
    }

    // ============================================================
    // 2b. LAWO (.mo1 & .f07-.f32 / .s07-.s32) Binär-Parser
    // ============================================================
    function findMo1Chunks(bytes) {
      const raw = [];
      let i = 0;

      while (i + 22 <= bytes.length) {
        if (
          bytes[i] === 0x46 && bytes[i + 1] === 0x4F &&
          bytes[i + 2] === 0x52 && bytes[i + 3] === 0x4D
        ) {
          const typeByte = bytes[i + 4];
          const compByte = bytes[i + 5];
          const hasSyncPrefix = i < 7 || bytes[i - 7] === 0xFF;
          if (
            hasSyncPrefix &&
            (typeByte === 0x30 || typeByte === 0x32 || typeByte === 0x36 || typeByte === 0x38) &&
            compByte === (0xFF - typeByte)
          ) {
            const maskByte = i >= 6 ? bytes[i - 6] : 0xFF;
            const projName = decodeCp850(bytes.subarray(i + 6, i + 14)).replace(/\0/g, '').trim();
            const declaredLen = (
              ((bytes[i + 18] << 24) >>> 0) +
              (bytes[i + 19] << 16) +
              (bytes[i + 20] << 8) +
              bytes[i + 21]
            );
            raw.push({
              type: String.fromCharCode(typeByte),
              maskByte,
              projName,
              chunkStart: i,
              payloadStart: i + 22,
              declaredLen
            });
            i += 22;
            continue;
          }
        }
        i++;
      }

      return raw.map((ch, idx) => {
        const nextStart = (idx + 1 < raw.length)
          ? Math.max(ch.payloadStart, raw[idx + 1].chunkStart - 7)
          : bytes.length;
        return {
          ...ch,
          chunkEnd: nextStart,
          payloadEnd: nextStart
        };
      });
    }

    /**
     * Dekodiert LAWO FORM8-Fonts (sowohl normale Text-Fonts für den LED-Simulator
     * als auch Symbol-Fonts wie BASLASYM.F24 für den 1-Bit BMP-Export).
     */
    function parseMo1Form8(bytes, chunk) {
      let fh = -1;
      const candidates = [chunk.payloadStart + 10];
      for (let off = chunk.payloadStart; off <= Math.min(chunk.payloadStart + 48, chunk.chunkEnd - 40); off++) {
        if (off !== chunk.payloadStart + 10) candidates.push(off);
      }

      for (const cand of candidates) {
        if (cand + 40 > chunk.chunkEnd) continue;
        const h = bytes[cand + 13];
        const firstC = bytes[cand + 15];
        const lastC = bytes[cand + 16];
        const cnt = bytes[cand + 17];
        const bpr = (bytes[cand + 28] << 8) | bytes[cand + 29];
        const bmpOff = (bytes[cand + 30] << 8) | bytes[cand + 31];
        if (
          h >= 5 && h <= 64 &&
          lastC >= firstC &&
          cnt === (lastC - firstC + 1) &&
          bpr >= 1 && bpr <= 2048 &&
          bmpOff >= 38 + cnt * 3 &&
          cand + bmpOff + bpr * h <= chunk.chunkEnd
        ) {
          fh = cand;
          break;
        }
      }

      if (fh === -1) return null;

      let nameEnd = fh;
      while (nameEnd < fh + 13 && bytes[nameEnd] !== 0x00) nameEnd++;
      const fontName = decodeCp850(bytes.subarray(fh, nameEnd)).trim().toUpperCase();
      if (!fontName) return null;

      const height = bytes[fh + 13];
      const baseline = bytes[fh + 14];
      const firstChar = bytes[fh + 15];
      const lastChar = bytes[fh + 16];
      const charCount = bytes[fh + 17];
      const bytesPerRow = (bytes[fh + 28] << 8) | bytes[candOrFh(fh) + 29];

      function candOrFh(v) { return v; }

      const bitmapOffset = (bytes[fh + 30] << 8) | bytes[fh + 31];
      const tableStart = fh + 38;
      const tableEnd = tableStart + charCount * 3;
      const bitmapStart = fh + bitmapOffset;
      const bitmapSize = bytesPerRow * height;

      // Eingebettete Symbolnamen zwischen Zeichentabelle und Bitmap auslesen
      const glyphNames = new Map();
      if (bitmapStart > tableEnd + 2) {
        const desc = bytes.subarray(tableEnd, bitmapStart);
        let p = 0;
        while (p < desc.length && desc[p] < 0x20) p++;
        while (p < desc.length) {
          let q = p;
          while (q < desc.length && desc[q] !== 0x00 && desc[q] !== 0x0D && desc[q] !== 0x0A) {
            q++;
          }
          if (q - p >= 2) {
            const charCode = desc[p];
            const label = decodeCp850(desc.subarray(p + 1, q)).trim();
            if (label && charCode >= firstChar && charCode <= lastChar) {
              glyphNames.set(charCode, label);
            }
          }
          p = q + 1;
          while (p < desc.length && desc[p] === 0x00) p++;
        }
      }

      const isSymbolFont = /SYM/i.test(fontName) || /SYM/i.test(chunk.projName || '') || glyphNames.size > 0;
      const glyphs = new Map();

      for (let idx = 0; idx < charCount; idx++) {
        const entryOff = tableStart + idx * 3;
        const rawWidth = bytes[entryOff];
        const bitOff = (bytes[entryOff + 1] << 8) | bytes[entryOff + 2];
        const charCode = firstChar + idx;

        if (rawWidth > 255) continue;
        if (rawWidth === 0) {
          if (charCode === 0x20) {
            const spW = Math.max(3, Math.round(height * 0.35));
            glyphs.set(charCode, {
              charCode,
              charText: ' ',
              label: '',
              fontName,
              width: spW,
              advance: spW + 1,
              hasLit: false,
              bmp: { width: spW, height, bytesPerRow: Math.ceil(spW / 8), data: new Uint8Array(Math.ceil(spW / 8) * height) }
            });
          }
          continue;
        }

        const width = rawWidth;
        const outBpr = Math.ceil(width / 8);
        const outData = new Uint8Array(outBpr * height);
        let hasLitPixel = false;

        for (let y = 0; y < height; y++) {
          const srcRow = bitmapStart + y * bytesPerRow;
          const dstRow = y * outBpr;
          for (let x = 0; x < width; x++) {
            const srcBitPos = bitOff + x;
            const srcByteIdx = srcRow + (srcBitPos >> 3);
            if (srcByteIdx >= bitmapStart + bitmapSize) continue;
            const bit = (bytes[srcByteIdx] >> (7 - (srcBitPos & 7))) & 1;
            if (bit) {
              hasLitPixel = true;
              outData[dstRow + (x >> 3)] |= (1 << (7 - (x & 7)));
            }
          }
        }

        if (isSymbolFont && !hasLitPixel) continue;

        glyphs.set(charCode, {
          charCode,
          charText: decodeCp850(new Uint8Array([charCode])),
          label: glyphNames.get(charCode) || '',
          fontName,
          width,
          advance: width + 1,
          hasLit: hasLitPixel,
          bmp: {
            width,
            height,
            bytesPerRow: outBpr,
            data: outData
          }
        });
      }

      return {
        fontName,
        projName: (chunk.projName || '').toUpperCase(),
        height,
        baseline,
        firstChar,
        lastChar,
        charCount,
        bytesPerRow,
        isSymbolFont,
        glyphs
      };
    }

    function parseMo1Form6(bytes, chunk) {
      const sub = bytes.subarray(chunk.payloadStart, chunk.payloadEnd);
      const info = {
        operator: '',
        city: '',
        vehicle: chunk.projName || '',
        displayName: '',
        width: 0,
        height: 0,
        fonts: [],
        slotToFontName: new Map(),
        symbolFontIndices: new Set()
      };

      if (sub.length >= 76) {
        info.operator = decodeCp850(sub.subarray(12, 28)).replace(/\0/g, '').trim();
        info.city = decodeCp850(sub.subarray(28, 52)).replace(/\0/g, '').trim();
        const veh = decodeCp850(sub.subarray(52, 76)).replace(/\0/g, '').trim();
        if (veh) info.vehicle = veh;
      }

      if (sub.length >= 198) {
        const rawDisp = decodeCp850(sub.subarray(164, 194)).replace(/\0/g, '').trim();
        if (rawDisp) info.displayName = rawDisp;

        const w16 = (sub[194] << 8) | sub[195];
        if (w16 >= 16 && w16 <= 512) {
          info.width = w16;
        } else if (sub[195] >= 16 && sub[195] <= 255) {
          info.width = sub[195];
        }

        for (let k = 196; k <= 203 && k + 1 < sub.length; k += 2) {
          const h16 = (sub[k] << 8) | sub[k + 1];
          if (h16 >= 7 && h16 <= 64) {
            info.height = h16;
            break;
          }
        }
      }

      const ascii = decodeCp850(sub);
      const fontRe = /[A-Za-z0-9_]+\.(?:F\d\d|S\d\d)/gi;
      let m;
      let firstSlotOffset = -1;
      const seenFonts = new Set();
      while ((m = fontRe.exec(ascii)) !== null) {
        const fname = m[0].toUpperCase();
        if (seenFonts.has(fname)) continue;
        seenFonts.add(fname);
        if (firstSlotOffset === -1) firstSlotOffset = m.index;
        const slotIdx = Math.max(0, Math.round((m.index - firstSlotOffset) / 16));
        const hMatch = fname.match(/\.[FS](\d\d)$/);
        const fHeight = hMatch ? parseInt(hMatch[1], 10) : 0;
        info.fonts.push({ index: slotIdx, name: fname, height: fHeight });
        info.slotToFontName.set(slotIdx, fname);
        if (fname.includes('SYM')) {
          info.symbolFontIndices.add(slotIdx);
        }
      }

      if (!info.height && info.fonts.length) {
        const normalHeights = info.fonts
          .filter(f => !f.name.includes('SYM') && f.height >= 7 && f.height <= 32)
          .map(f => f.height);
        if (normalHeights.length) {
          info.height = Math.max(...normalHeights);
        }
      }

      return info;
    }

    function makeMo1SymAddr(fontOrder, charCode) {
      return 0x100000 + (fontOrder << 8) + (charCode & 0xFF);
    }

    function parseMo1Table(bytes, chunk, slotToSymFont) {
      const records = new Map();
      const start = chunk.payloadStart;
      const end = chunk.payloadEnd;
      if (start + 14 > end) return { shortCode: '', records };

      const shortCode = decodeCp850(bytes.subarray(start + 6, start + 10)).replace(/\0/g, '').trim();
      let pos = start + 10;

      while (pos + 4 <= end) {
        const znr = (bytes[pos] << 8) | bytes[pos + 1];
        if (znr === 0xFFFF) break;

        const recLen = (bytes[pos + 2] << 8) | bytes[pos + 3];
        if (recLen < 4 || pos + recLen > end) break;

        const recEnd = pos + recLen;
        let cur = pos + 4;
        pos = recEnd;

        if (recLen <= 6) continue;

        const blocks = [];
        let isPeriodic = false;
        let pageCompleted = false;

        while (cur < recEnd) {
          const b = bytes[cur];
          if (b === 0x80 && cur + 2 >= recEnd) break;

          if (b === 0x48) {
            if (blocks.some(x => x.type === 'text' || x.type === 'bmp')) {
              blocks.push({ type: 'delete' });
              isPeriodic = true;
              pageCompleted = false;
            }
            const isInlineHeader = (cur + 6 < recEnd) && bytes[cur + 6] >= 0x20 && bytes[cur + 5] < 0x20;
            if (!isInlineHeader) {
              cur++;
              continue;
            }
          }

          if (cur + 6 >= recEnd) break;
          if (bytes[cur + 6] < 0x20) {
            cur++;
            continue;
          }

          if (pageCompleted) {
            blocks.push({ type: 'delete' });
            isPeriodic = true;
            pageCompleted = false;
          }

          const b0 = bytes[cur];
          const b1 = bytes[cur + 1];
          const x = bytes[cur + 2];
          const y = bytes[cur + 3];
          const fontIdx = b1 & 0x0F;
          const vAlign = b1 & 0x60;

          let q = cur + 6;
          while (q < recEnd && bytes[q] !== 0x00) {
            q++;
          }

          const rawSlice = bytes.subarray(cur + 6, q);
          const rawText = decodeCp850(rawSlice);
          cur = q + 1;

          let effY = 0;
          if (y >= 4) {
            effY = y;
          } else if (vAlign === 0x40) {
            effY = 12;
          } else if (vAlign === 0x60) {
            effY = 4;
          }

          const symFontInfo = slotToSymFont ? slotToSymFont.get(fontIdx) : null;
          if (symFontInfo) {
            for (let k = 0; k < rawSlice.length; k++) {
              const ch = rawSlice[k];
              if (ch === 0x20) continue;
              const glyph = symFontInfo.font ? symFontInfo.font.glyphs.get(ch) : null;
              blocks.push({
                type: 'bmp',
                addr: makeMo1SymAddr(symFontInfo.order, ch),
                bmp: glyph ? glyph.bmp : null,
                label: glyph ? glyph.label : '',
                fontName: symFontInfo.fontName,
                charCode: ch,
                fontIdx,
                x,
                y: effY
              });
            }
          } else if (rawText.trim().length > 0) {
            blocks.push({
              type: 'text',
              text: rawText,
              fontIdx,
              x,
              y: effY
            });
          }

          if ((b0 & 0x80) !== 0) {
            pageCompleted = true;
          }
        }

        const hasUseful = blocks.some(blk => blk.type === 'text' || blk.type === 'bmp');
        if (hasUseful && !records.has(znr)) {
          records.set(znr, { isPeriodic, blocks });
        }
      }

      return { shortCode, records };
    }

    function buildStandaloneLawoFontResult(parsedFonts, fileName) {
      const fonts = {};
      const mo1SymbolGlyphs = [];
      const records = new Map();
      let maxH = 16;

      parsedFonts.forEach((pf, idx) => {
        fonts[idx] = {
          index: idx,
          name: pf.fontName,
          height: pf.height,
          glyphs: pf.glyphs
        };
        if (pf.height > maxH) maxH = pf.height;

        for (const glyph of pf.glyphs.values()) {
          if (!glyph.hasLit) continue;
          const addr = makeMo1SymAddr(idx, glyph.charCode);
          mo1SymbolGlyphs.push({
            addr,
            bmp: glyph.bmp,
            label: glyph.label,
            fontName: pf.fontName,
            charCode: glyph.charCode,
            charText: glyph.charText
          });

          const znr = idx * 256 + glyph.charCode;
          const title = glyph.label || `Zeichen '${glyph.charText}' (0x${glyph.charCode.toString(16).toUpperCase().padStart(2, '0')})`;
          records.set(znr, {
            isPeriodic: false,
            blocks: [
              {
                type: 'bmp',
                addr,
                bmp: glyph.bmp,
                label: glyph.label,
                fontName: pf.fontName,
                charCode: glyph.charCode,
                fontIdx: idx,
                x: 2,
                y: 1
              },
              {
                type: 'text',
                text: title,
                fontIdx: idx,
                x: Math.min(120, glyph.bmp.width + 8),
                y: 1
              }
            ]
          });
        }
      });

      const primaryName = parsedFonts[0]?.fontName || fileName;
      return {
        format: 'LAWO-FONT',
        meta: {
          vehicle: '',
          prog: `LAWO Font (${primaryName})`,
          date: '',
          db: `${mo1SymbolGlyphs.length} Glyphen / Symbole`,
          signNames: { 1: primaryName },
          mo1LineCount: 0,
          mo1SymbolFontNames: parsedFonts.map(f => f.fontName)
        },
        fonts,
        signs: [{
          addr: 1,
          name: `Font-Vorschau (${primaryName})`,
          width: 160,
          height: maxH + 2,
          typeByte: 0xFF,
          fonts,
          records,
          lineRecords: new Map()
        }],
        mo1SymbolGlyphs
      };
    }

    function parseRawLawoFont(arrayBuffer, fileName) {
      const bytes = new Uint8Array(arrayBuffer);
      const parsedFont = parseMo1Form8(bytes, {
        payloadStart: 0,
        chunkEnd: bytes.length,
        projName: fileName || ''
      });
      if (!parsedFont || parsedFont.glyphs.size === 0) return null;
      return buildStandaloneLawoFontResult([parsedFont], fileName);
    }

    function parseMo1(arrayBuffer, fileName) {
      const bytes = new Uint8Array(arrayBuffer);
      const chunks = findMo1Chunks(bytes);
      if (chunks.length === 0) {
        throw new Error('Keine gültigen LAWO FORM-Blöcke in der .mo1 Datei gefunden.');
      }

      const meta = {
        vehicle: '',
        prog: 'LAWO Monitor (.MO1)',
        date: '',
        db: '',
        signNames: {},
        mo1LineCount: 0,
        mo1SymbolFontNames: []
      };

      const fonts = {};
      const form8ByName = new Map();
      const allForm8Fonts = [];
      const mo1SymbolGlyphs = [];
      let symFontOrder = 0;

      // 1. Alle FORM8-Font-Chunks inkl. Pixel-Glyphen parsen
      for (const ch of chunks) {
        if (ch.type !== '8') continue;
        const parsedFont = parseMo1Form8(bytes, ch);
        const fIdx = Object.keys(fonts).length;
        if (parsedFont) {
          allForm8Fonts.push(parsedFont);
          const fEntry = {
            index: fIdx,
            name: parsedFont.fontName,
            height: parsedFont.height,
            glyphs: parsedFont.glyphs
          };
          fonts[fIdx] = fEntry;
          form8ByName.set(parsedFont.fontName, parsedFont);
          const shortKey = parsedFont.fontName.split('.')[0];
          if (shortKey && !form8ByName.has(shortKey)) form8ByName.set(shortKey, parsedFont);
          if (parsedFont.projName) form8ByName.set(parsedFont.projName, parsedFont);

          if (parsedFont.isSymbolFont && parsedFont.glyphs.size > 0) {
            const order = symFontOrder++;
            parsedFont._symOrder = order;
            meta.mo1SymbolFontNames.push(parsedFont.fontName);

            for (const glyph of parsedFont.glyphs.values()) {
              if (!glyph.hasLit) continue;
              mo1SymbolGlyphs.push({
                addr: makeMo1SymAddr(order, glyph.charCode),
                bmp: glyph.bmp,
                label: glyph.label,
                fontName: parsedFont.fontName,
                charCode: glyph.charCode,
                charText: glyph.charText
              });
            }
          }
        } else {
          fonts[fIdx] = { index: fIdx, name: ch.projName || `Font ${fIdx}`, height: 0 };
        }
      }

      // Falls Datei ausschließlich FORM8-Fonts enthält (z. B. einzelne .F24 / .S07 Datei)
      if (chunks.every(c => c.type === '8') && allForm8Fonts.length > 0) {
        return buildStandaloneLawoFontResult(allForm8Fonts, fileName);
      }

      // 2. Anzeigen nach Adress-Maske gruppieren
      const byMask = new Map();
      const ensureGroup = mask => {
        if (!byMask.has(mask)) {
          byMask.set(mask, { mask, form0: null, form2: null, form6: null });
        }
        return byMask.get(mask);
      };

      for (const ch of chunks) {
        if (ch.type === '8') continue;
        const grp = ensureGroup(ch.maskByte);
        if (ch.type === '0' && !grp.form0) grp.form0 = ch;
        else if (ch.type === '2' && !grp.form2) grp.form2 = ch;
        else if (ch.type === '6' && !grp.form6) grp.form6 = ch;
      }

      const signs = [];
      let nextAddr = 1;

      for (const grp of byMask.values()) {
        const info = grp.form6 ? parseMo1Form6(bytes, grp.form6) : null;
        const slotToSymFont = new Map();
        const signFonts = {};

        if (info) {
          if (!meta.vehicle && info.vehicle) meta.vehicle = info.vehicle;
          if (!meta.db && (info.operator || info.city)) {
            meta.db = [info.operator, info.city].filter(Boolean).join(' / ');
          }
          if (info.fonts.length && Object.keys(fonts).length === 0) {
            info.fonts.forEach(f => { fonts[f.index] = f; });
          }

          for (const [slotIdx, fname] of info.slotToFontName.entries()) {
            const baseKey = fname.split('.')[0];
            const f8 = form8ByName.get(fname) || form8ByName.get(baseKey) || null;
            const hMatch = fname.match(/\.[FS](\d\d)$/i);
            const fallbackH = hMatch ? parseInt(hMatch[1], 10) : 0;

            signFonts[slotIdx] = f8
              ? { index: slotIdx, name: f8.fontName, height: f8.height, glyphs: f8.glyphs }
              : { index: slotIdx, name: fname, height: fallbackH };

            if ((f8 && f8.isSymbolFont) || info.symbolFontIndices.has(slotIdx)) {
              const order = (f8 && typeof f8._symOrder === 'number') ? f8._symOrder : (10 + slotIdx);
              slotToSymFont.set(slotIdx, {
                order,
                fontName: fname,
                font: f8
              });
            }
          }
        }

        const zParsed = grp.form0
          ? parseMo1Table(bytes, grp.form0, slotToSymFont)
          : { shortCode: '', records: new Map() };
        const lParsed = grp.form2
          ? parseMo1Table(bytes, grp.form2, slotToSymFont)
          : { shortCode: '', records: new Map() };

        if (lParsed.records.size > meta.mo1LineCount) {
          meta.mo1LineCount = lParsed.records.size;
        }

        const addr = nextAddr++;
        const dispName = (info && info.displayName)
          || zParsed.shortCode
          || lParsed.shortCode
          || `Adresse ${addr}`;

        signs.push({
          addr,
          name: dispName,
          width: info ? info.width : 0,
          height: info ? info.height : 0,
          typeByte: grp.mask,
          fonts: signFonts,
          records: zParsed.records,
          lineRecords: lParsed.records
        });
      }

      if (signs.length === 0 || signs.every(s => s.records.size === 0 && s.lineRecords.size === 0)) {
        throw new Error('In dieser .mo1 Datei wurden keine FORM0/FORM2-Anzeigedaten gefunden.');
      }

      return { format: 'MO1', meta, fonts, signs, mo1SymbolGlyphs };
    }

    // ============================================================
    // 2c. iCenter CSV Re-Import Parser (inkl. Alternate Alt+Enter)
    // ============================================================
    function decodeTextBufferAuto(bytes) {
      if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        return new TextDecoder('utf-8').decode(bytes.subarray(3));
      }
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch (_) {
        return dec1252.decode(bytes);
      }
    }

    function parseCsvMatrix(text, delim) {
      const rows = [];
      let row = [];
      let field = '';
      let inQuotes = false;

      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
          if (ch === '"') {
            if (i + 1 < text.length && text[i + 1] === '"') {
              field += '"';
              i++;
            } else {
              inQuotes = false;
            }
          } else if (ch === '\r') {
            // \r innerhalb von Quotes überspringen, \n bleibt als Alternate-Zeilenumbruch erhalten
          } else {
            field += ch;
          }
        } else {
          if (ch === '"') {
            inQuotes = true;
          } else if (ch === delim) {
            row.push(field);
            field = '';
          } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            row.push(field);
            if (row.some(c => c.length > 0)) rows.push(row);
            row = [];
            field = '';
          } else {
            field += ch;
          }
        }
      }
      if (field.length > 0 || row.length > 0) {
        row.push(field);
        if (row.some(c => c.length > 0)) rows.push(row);
      }
      return rows;
    }

    function synthesizeBlocksFromText(text, lineText, signHeight) {
      const blocks = [];
      const phases = String(text ?? '').split('\n');
      const isPeriodic = phases.length > 1;
      const lineStr = String(lineText ?? '').trim();
      const xStart = lineStr ? Math.min(36, lineStr.length * 6 + 6) : 2;

      phases.forEach((ph, pIdx) => {
        if (pIdx > 0) {
          blocks.push({ type: 'delete' });
        }
        if (lineStr) {
          blocks.push({
            type: 'text',
            text: lineStr,
            fontIdx: 0,
            x: 1,
            y: Math.max(0, Math.floor(((signHeight || 16) - 7) / 2))
          });
        }
        const vLines = ph.split('$$').map(s => s.trim()).filter(Boolean);
        if (vLines.length <= 1) {
          if (vLines[0]) {
            blocks.push({
              type: 'text',
              text: vLines[0],
              fontIdx: 0,
              x: xStart,
              y: Math.max(0, Math.floor(((signHeight || 16) - 7) / 2))
            });
          }
        } else {
          vLines.forEach((vl, lIdx) => {
            blocks.push({
              type: 'text',
              text: vl,
              fontIdx: 0,
              x: xStart,
              y: lIdx * 9
            });
          });
        }
      });

      return { isPeriodic, blocks };
    }

    function parseICenterCsv(arrayBuffer, fileName) {
      const bytes = new Uint8Array(arrayBuffer);
      const rawText = decodeTextBufferAuto(bytes);
      const firstLine = (rawText.split(/\r?\n/)[0] || '');
      const semiCount = (firstLine.match(/;/g) || []).length;
      const commaCount = (firstLine.match(/,/g) || []).length;
      const delim = semiCount >= commaCount ? ';' : ',';

      const matrix = parseCsvMatrix(rawText, delim);
      if (matrix.length === 0) {
        throw new Error('Die geladene CSV-Datei ist leer.');
      }

      const headerUpper = matrix[0].map(h => h.trim().toUpperCase());
      const isCsv1 = headerUpper.some(h => h.includes('ZNR_NR') || h === 'ATR' || h.includes('ZNR_TEXT'));
      const isCsv2 = headerUpper[0]?.startsWith('#DESTINFO') || (matrix[0].length >= 2 && /^\d+$/.test(matrix[0][0].trim()));

      if (!isCsv1 && !isCsv2) {
        throw new Error('Unbekanntes CSV-Format. Erwartet iCenter-Mapping (ZNR_NR / ZNR_TEXT) oder Destinfo-CSV (#Destinfo;#linie).');
      }

      const frontRecords = new Map();
      const sideRecords = new Map();
      const csvRowsMeta = new Map();
      let importedBasisVersion = '';

      if (isCsv1) {
        const idxBasis = headerUpper.findIndex(h => h.includes('BASIS_VERSION'));
        const idxZnr = headerUpper.findIndex(h => h.includes('ZNR_NR'));
        const idxKurz = headerUpper.findIndex(h => h.includes('FAHRERKURZTEXT'));
        const idxSide = headerUpper.findIndex(h => h.includes('SEITENTEXT'));
        const idxFront = headerUpper.findIndex(h => h.includes('ZNR_TEXT'));

        for (let r = 1; r < matrix.length; r++) {
          const cols = matrix[r];
          const znr = parseInt((cols[idxZnr >= 0 ? idxZnr : 2] || '').trim(), 10);
          if (Number.isNaN(znr)) continue;

          const basis = idxBasis >= 0 ? (cols[idxBasis] || '').trim() : '';
          if (!importedBasisVersion && basis) importedBasisVersion = basis;
          const kurz = idxKurz >= 0 ? (cols[idxKurz] || '') : '';
          const side = idxSide >= 0 ? (cols[idxSide] || '') : '';
          const front = idxFront >= 0 ? (cols[idxFront] || '') : '';

          csvRowsMeta.set(znr, { znr, basisVersion: basis, kurztext: kurz, side, front, line: '' });
          frontRecords.set(znr, synthesizeBlocksFromText(front, '', 19));
          sideRecords.set(znr, synthesizeBlocksFromText(side, '', 16));
        }
      } else {
        const startRow = headerUpper[0]?.startsWith('#') ? 1 : 0;
        for (let r = startRow; r < matrix.length; r++) {
          const cols = matrix[r];
          const znr = parseInt((cols[0] || '').trim(), 10);
          if (Number.isNaN(znr)) continue;
          const lineVal = (cols[1] || '').trim();
          csvRowsMeta.set(znr, { znr, basisVersion: '', kurztext: '', side: '', front: '', line: lineVal });
          frontRecords.set(znr, synthesizeBlocksFromText('', lineVal, 19));
          sideRecords.set(znr, synthesizeBlocksFromText('', lineVal, 16));
        }
      }

      if (csvRowsMeta.size === 0) {
        throw new Error('Keine gültigen Zielnummern in der CSV-Datei gefunden.');
      }

      return {
        format: 'CSV',
        csvDelim: delim,
        importedBasisVersion,
        csvRowsMeta,
        meta: {
          vehicle: '',
          prog: `iCenter CSV Re-Import (${isCsv1 ? 'CSV 1 Mapping' : 'CSV 2 Destinfo'})`,
          date: '',
          db: `${csvRowsMeta.size} Datensätze`,
          signNames: { 1: 'Front (CSV)', 2: 'Seite (CSV)' }
        },
        fonts: {},
        signs: [
          { addr: 1, name: 'Frontanzeige (CSV)', width: 160, height: 19, typeByte: 0, records: frontRecords, lineRecords: new Map() },
          { addr: 2, name: 'Seitenanzeige (CSV)', width: 112, height: 16, typeByte: 0, records: sideRecords, lineRecords: new Map() }
        ]
      };
    }

    function parseFileBuffer(arrayBuffer, fileName) {
      const bytes = new Uint8Array(arrayBuffer);
      const name = fileName || '';

      if (/\.csv$/i.test(name)) {
        return parseICenterCsv(arrayBuffer, name);
      }

      // Magic-Bytes auf LAWO FORM0/2/6/8 prüfen
      let hasFormMagic = false;
      const scanLimit = Math.min(bytes.length - 6, 256);
      for (let i = 0; i < scanLimit; i++) {
        if (
          bytes[i] === 0x46 && bytes[i + 1] === 0x4F &&
          bytes[i + 2] === 0x52 && bytes[i + 3] === 0x4D
        ) {
          hasFormMagic = true;
          break;
        }
      }

      if (hasFormMagic) {
        return parseMo1(arrayBuffer, name);
      }

      // GORBA .ntd
      if (bytes.length >= 0xC4 && bytes[0] === 0x52 && !/\.fon$/i.test(name)) {
        return parseNtd(arrayBuffer);
      }

      // Einzelne LAWO Font-/Symboldateien (.f07-.f32, .s07-.s32) ohne FORM-Wrapper
      if (/\.[fs]\d\d$/i.test(name)) {
        const rawLawo = parseRawLawoFont(arrayBuffer, name);
        if (rawLawo) return rawLawo;
      }

      // Einzelne GORBA Font-Dateien (.fon)
      if (/\.fon$/i.test(name)) {
        return parseGorbaFon(arrayBuffer, name);
      }

      // Fallback-Auto-Erkennung für Dateien ohne Standard-Endung
      const rawLawoFallback = parseRawLawoFont(arrayBuffer, name);
      if (rawLawoFallback) return rawLawoFallback;

      if (bytes.length >= 0xC4 && bytes[0] === 0x52) {
        return parseNtd(arrayBuffer);
      }

      // Letzter Fallback: Prüfen, ob es eine Text-CSV ist
      const headAscii = dec1252.decode(bytes.subarray(0, Math.min(120, bytes.length)));
      if (/^(?:\uFEFF)?(?:atr[;,]|#Destinfo)/i.test(headAscii.trim())) {
        return parseICenterCsv(arrayBuffer, name);
      }

      throw new Error('Unbekanntes Dateiformat. Unterstützt werden GORBA (.ntd, .fon), LAWO (.mo1, .f07–.f32, .s07–.s32) und iCenter (.csv).');
    }

    // ============================================================
    // 3. Zeilen-Aufbereitung, Linien-Extraktion, Kurztext & Prüfroutine
    // ============================================================
    function formatPhaseBlocks(textBlocks, opts) {
      if (!textBlocks || textBlocks.length === 0) return '';
      const sorted = [...textBlocks].sort((a, b) => {
        if (Math.abs(a.y - b.y) >= 4) return a.y - b.y;
        return a.x - b.x;
      });

      const visualLines = [];
      for (const blk of sorted) {
        let val = opts.ibisUmlauts ? convertIbisUmlauts(blk.text) : blk.text;
        val = opts.trim ? val.trim() : val;
        if (!val) continue;
        const prev = visualLines[visualLines.length - 1];
        if (prev && Math.abs(blk.y - prev.y) < 4) {
          prev.parts.push(val);
        } else {
          visualLines.push({ y: blk.y, parts: [val] });
        }
      }
      return visualLines.map(l => l.parts.join(' ')).join('$$');
    }

    function extractDisplayData(record, opts, hintLine = '') {
      const blocks = record ? record.blocks : null;
      const isPeriodic = Boolean(record && record.isPeriodic);

      if (!blocks || blocks.length === 0) {
        return { text: '', line: '', hasBmp: false, bmps: [], phaseCount: 0, isPeriodic };
      }

      const bmps = blocks.filter(b => b.type === 'bmp' && b.bmp);
      const hasBmp = blocks.some(b => b.type === 'bmp');
      const allTextBlocks = blocks.filter(b => b.type === 'text');
      if (allTextBlocks.length === 0) {
        return { text: '', line: '', hasBmp, bmps, phaseCount: 0, isPeriodic };
      }

      const rawPhases = [[]];
      for (const blk of blocks) {
        if (blk.type === 'delete') {
          if (rawPhases[rawPhases.length - 1].length > 0) {
            rawPhases.push([]);
          }
        } else if (blk.type === 'text') {
          rawPhases[rawPhases.length - 1].push(blk);
        }
      }
      const phases = rawPhases.filter(p => p.length > 0);

      let userRe;
      try {
        userRe = new RegExp(opts.lineRegex);
      } catch (_) {
        userRe = /^[A-Za-z]?\d{1,4}[A-Za-z]?$/;
      }

      const extraLineRe = /^(?:(?:EV|SCO|SCOL|MIL|SIV)\d{0,3}|[A-Za-z]{1,2}\d{1,4}[A-Za-z]?|\d{1,4}[A-Za-z]?\/\d{1,4}[A-Za-z]?|R)$/;
      const normHint = (hintLine || '').trim().toUpperCase();

      let detectedLine = '';
      let lineBlockRef = null;

      // A) Separater Linienblock in der linken Spalte (inkl. vertikal zentrierter Linien y > 4)
      if (opts.stripLine && allTextBlocks.length >= 2) {
        const firstPhase = phases[0] || allTextBlocks;
        const candidates = firstPhase.filter(tb => {
          const cleaned = tb.text.trim();
          if (!cleaned || tb.x > opts.lineMaxX) return false;

          const matchesHint = normHint && cleaned.toUpperCase() === normHint;
          const matchesPattern = userRe.test(cleaned) || extraLineRe.test(cleaned);
          if (!matchesHint && !matchesPattern) return false;

          const phaseOthers = firstPhase.filter(o => o !== tb);
          const others = phaseOthers.length > 0 ? phaseOthers : allTextBlocks.filter(o => o !== tb);
          if (others.length === 0) return false;

          const hasRightBlock = others.some(o => o.x >= tb.x + 8);
          const hasStackedLeftBlock = others.some(o => o.x < tb.x + 8);
          const sameRowOverlap = others.some(o => Math.abs(o.y - tb.y) < 5 && o.x < tb.x + 8);

          if (!hasStackedLeftBlock) {
            return hasRightBlock;
          }
          return tb.y <= 4 && hasRightBlock && !sameRowOverlap;
        });

        if (candidates.length >= 1) {
          candidates.sort((a, b) => a.x - b.x || a.y - b.y);
          lineBlockRef = candidates[0];
          detectedLine = lineBlockRef.text.trim();
        }
      }

      // Falls Linienblock in mehreren Wechselphasen identisch wiederholt wird, alle Referenzen entfernen
      const isMatchingLineBlk = blk => {
        if (!lineBlockRef) return false;
        if (blk === lineBlockRef) return true;
        return blk.x <= opts.lineMaxX && blk.text.trim() === detectedLine;
      };

      let phaseTexts = phases
        .map(p => p.filter(b => !isMatchingLineBlk(b)))
        .map(p => formatPhaseBlocks(p, opts))
        .filter(Boolean);

      // B) Linien-Präfix auch aus kombinierten Einzeltexten trennen (z. B. "EV1 LAUSANNE" -> "LAUSANNE")
      if (opts.stripLine && opts.stripLinePrefix && !detectedLine && phaseTexts.length > 0) {
        const prefixMatch = phaseTexts[0].match(/^([^\s$]+)\s+(.+)$/);
        if (prefixMatch) {
          const candToken = prefixMatch[1].trim();
          const restFirst = prefixMatch[2].trim();
          const hasTrailingDot = candToken.endsWith('.');
          const matchesHint = normHint && candToken.toUpperCase() === normHint;
          const strictPrefixRe = /^(?:(?:EV|SCO|SCOL|MIL|SIV)\d{1,3}|EV|[A-LN-Za-ln-z]\d{1,3}[A-Za-z]?|\d{1,4}[A-Za-z]?\/\d{1,4}[A-Za-z]?|\d{1,3}[A-Za-z]?)$/;
          const matchesPattern = !hasTrailingDot && (userRe.test(candToken) || strictPrefixRe.test(candToken));

          if ((matchesHint || matchesPattern) && restFirst.length >= 2 && /[A-Za-zÀ-ÿ]/.test(restFirst)) {
            detectedLine = candToken;
            const escTok = candToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const stripRe = new RegExp(`^${escTok}\\s+`, 'i');
            phaseTexts = phaseTexts.map(pt => pt.replace(stripRe, ''));
          }
        }
      }

      let finalText = '';
      if (phaseTexts.length === 1) {
        finalText = phaseTexts[0];
      } else if (phaseTexts.length > 1) {
        const mode = opts.periodicMode || 'alternate';
        if (mode === 'alternate') {
          finalText = phaseTexts.join('\n');
        } else if (mode === 'last') {
          finalText = phaseTexts[phaseTexts.length - 1];
        } else if (mode === 'all_pipe') {
          finalText = phaseTexts.join(' | ');
        } else if (mode === 'all_dd') {
          finalText = phaseTexts.join('$$');
        } else {
          finalText = phaseTexts[0];
        }
      }

      return {
        text: finalText,
        line: detectedLine,
        hasBmp,
        bmps,
        phaseCount: phaseTexts.length,
        isPeriodic
      };
    }

    function generateKurztext(front, side, line, mode) {
      if (!mode || mode === 'empty') return '';
      const rawBase = (front && front.trim()) ? front : (side || '');
      // Bei Wechseltexten erste Phase bevorzugen oder zusammenfassen, $$ durch Leerzeichen ersetzen
      const firstPhase = rawBase.split('\n')[0] || rawBase;
      let clean = firstPhase.replace(/\$\$/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean && !line) return '';

      if (mode === 'line_front_20') {
        const combined = [line ? line.trim() : '', clean].filter(Boolean).join(' ');
        return combined.slice(0, 20).trim();
      }
      if (mode === 'front_16') {
        return clean.slice(0, 16).trim();
      }
      if (mode === 'front_20') {
        return clean.slice(0, 20).trim();
      }
      return clean;
    }

    function computeRowWarnings(row) {
      const warns = [];
      const fTrim = (row.front || '').trim();
      const sTrim = (row.side || '').trim();
      const hasAnyBmp = Boolean(row.frontBmp || row.sideBmp);

      if (!fTrim && !sTrim && !hasAnyBmp) {
        warns.push('Zieltext komplett leer (ohne Grafik)');
      } else {
        if (fTrim && !sTrim && !row.sideBmp) {
          warns.push('Seitentext (Spalte E) ist leer');
        }
        if (!fTrim && sTrim && !row.frontBmp) {
          warns.push('Fronttext (Spalte F) ist leer');
        }
      }

      if (/[{|}~\[\\\]]/.test(`${row.front || ''}${row.side || ''}${row.kurztext || ''}`)) {
        warns.push('Unkonvertierte IBIS-Zeichen ({ | } ~ [ \\ ]) im Text');
      }

      const allSegments = `${row.front || ''}\n${row.side || ''}`
        .split(/[\n]/)
        .flatMap(p => p.split('$$'))
        .map(s => s.trim())
        .filter(Boolean);

      if (allSegments.some(seg => seg.length > 38)) {
        warns.push('Überlänge (> 38 Zeichen in einer einzelnen Anzeigezeile)');
      }

      if (!row.line && fTrim) {
        const firstSeg = allSegments[0] || '';
        if (/^(?:EV\d{1,3}|SCO\d{0,2}|[A-LN-Z]\d{1,3}|\d{1,3}[A-Z]?)\s+[A-Za-zÀ-ÿ]{2,}/.test(firstSeg) && !/^\d+\./.test(firstSeg)) {
          warns.push('Mögliches Linien-Präfix noch im Zieltext enthalten');
        }
      }

      row.warnings = warns;
      return warns;
    }

    function refreshAllWarnings() {
      let warnRows = 0;
      for (const r of state.rows) {
        if (computeRowWarnings(r).length > 0) warnRows++;
      }
      const badgeEl = $('warnFilterCount');
      if (badgeEl) badgeEl.textContent = String(warnRows);
      return warnRows;
    }

    function buildLineTelegrams(opts) {
      const list = [];
      if (!state.parsed || !Array.isArray(state.parsed.signs)) {
        state.lineTelegrams = [];
        return;
      }

      const codeMap = new Map();
      for (const sign of state.parsed.signs) {
        if (!sign.lineRecords || sign.lineRecords.size === 0) continue;
        for (const [lCode, rec] of sign.lineRecords.entries()) {
          if (!codeMap.has(lCode)) {
            codeMap.set(lCode, { code: lCode, perSign: [], hasBmp: false, isPeriodic: false });
          }
          const entry = codeMap.get(lCode);
          const txts = (rec.blocks || [])
            .filter(b => b.type === 'text')
            .map(b => {
              let t = opts.ibisUmlauts ? convertIbisUmlauts(b.text) : b.text;
              return opts.trim ? t.trim() : t;
            })
            .filter(Boolean);
          const hasBmp = (rec.blocks || []).some(b => b.type === 'bmp');
          if (hasBmp) entry.hasBmp = true;
          if (rec.isPeriodic) entry.isPeriodic = true;

          const joined = txts.join(' ') || (hasBmp ? '[Symbol]' : '');
          if (joined) {
            entry.perSign.push({
              addr: sign.addr,
              name: sign.name,
              text: joined,
              hasBmp
            });
          }
        }
      }

      for (const item of codeMap.values()) {
        if (item.perSign.length === 0) continue;
        const uniqueTexts = [...new Set(item.perSign.map(p => p.text))];
        item.primaryText = uniqueTexts[0] || '';
        item.details = item.perSign.map(p => `Adr.${p.addr}: ${p.text}`).join(' | ');
        list.push(item);
      }

      list.sort((a, b) => a.code - b.code);
      state.lineTelegrams = list;
    }

    function makeDefaultMo1SymbolFileName(label, fontName, charCode, fallbackId) {
      if (label) {
        const clean = label
          .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
          .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
          .replace(/ß/g, 'ss')
          .replace(/[^A-Za-z0-9._-]+/g, '_')
          .replace(/^_+|_+$/g, '');
        if (clean) return `${clean}.bmp`;
      }
      if (fontName && typeof charCode === 'number') {
        const base = fontName.split('.')[0].replace(/[^A-Za-z0-9_-]/g, '_');
        const hex = charCode.toString(16).toUpperCase().padStart(2, '0');
        return `${base}_0x${hex}.bmp`;
      }
      return `Sym${String(fallbackId).padStart(2, '0')}.bmp`;
    }

    function buildSymbolIndex(frontAddr, sideAddr) {
      const byAddr = new Map();

      const registerBmps = (znr, text, bmps, displayLabel, signAddr) => {
        for (const blk of bmps) {
          if (!blk.bmp) continue;
          let entry = byAddr.get(blk.addr);
          if (!entry) {
            entry = {
              id: 0,
              addr: blk.addr,
              width: blk.bmp.width,
              height: blk.bmp.height,
              bytesPerRow: blk.bmp.bytesPerRow,
              data: blk.bmp.data,
              label: blk.label || '',
              fontName: blk.fontName || '',
              charCode: typeof blk.charCode === 'number' ? blk.charCode : null,
              usages: []
            };
            byAddr.set(blk.addr, entry);
          }
          entry.usages.push({
            znr,
            display: displayLabel,
            signAddr,
            x: blk.x,
            y: blk.y,
            text: (text || '').replace(/\n/g, ' / ')
          });
        }
      };

      for (const r of state.rows) {
        if (r.frontBmps.length) registerBmps(r.znr, r.front, r.frontBmps, 'Front', frontAddr);
        if (r.sideBmps.length) registerBmps(r.znr, r.side, r.sideBmps, 'Seite', sideAddr);
      }

      if (state.parsed && Array.isArray(state.parsed.mo1SymbolGlyphs)) {
        for (const g of state.parsed.mo1SymbolGlyphs) {
          if (!byAddr.has(g.addr)) {
            byAddr.set(g.addr, {
              id: 0,
              addr: g.addr,
              width: g.bmp.width,
              height: g.bmp.height,
              bytesPerRow: g.bmp.bytesPerRow,
              data: g.bmp.data,
              label: g.label || '',
              fontName: g.fontName || '',
              charCode: g.charCode,
              usages: []
            });
          } else {
            const existing = byAddr.get(g.addr);
            if (!existing.label && g.label) existing.label = g.label;
            if (!existing.fontName && g.fontName) existing.fontName = g.fontName;
            if (existing.charCode === null) existing.charCode = g.charCode;
          }
        }
      }

      const list = [...byAddr.values()].sort((a, b) => {
        const aUsed = a.usages.length > 0 ? 0 : 1;
        const bUsed = b.usages.length > 0 ? 0 : 1;
        if (aUsed !== bUsed) return aUsed - bUsed;
        if (a.usages.length && b.usages.length) {
          const minA = Math.min(...a.usages.map(u => u.znr));
          const minB = Math.min(...b.usages.map(u => u.znr));
          if (minA !== minB) return minA - minB;
        }
        return a.addr - b.addr;
      });

      list.forEach((sym, idx) => {
        sym.id = idx + 1;
        sym.usages.sort((a, b) => a.znr - b.znr || a.signAddr - b.signAddr || a.x - b.x);
        const savedName = state.symbolNames[sym.addr];
        const defaultName = sym.fontName
          ? makeDefaultMo1SymbolFileName(sym.label, sym.fontName, sym.charCode, sym.id)
          : `Sym${String(sym.id).padStart(2, '0')}.bmp`;
        sym.fileName = savedName || defaultName;
        state.symbolNames[sym.addr] = sym.fileName;
      });

      state.symbols = list;
    }

    function rebuildRows() {
      if (!state.parsed) return;

      const frontAddr = parseInt($('selFront')?.value ?? '1', 10);
      const sideAddr = parseInt($('selSide')?.value ?? '2', 10);

      const frontSign = state.parsed.signs.find(s => s.addr === frontAddr);
      const sideSign = state.parsed.signs.find(s => s.addr === sideAddr);

      const znrSet = new Set();
      if (frontSign) frontSign.records.forEach((_, k) => znrSet.add(k));
      if (sideSign) sideSign.records.forEach((_, k) => znrSet.add(k));

      const isCp850Format = state.parsed.format === 'MO1' || state.parsed.format === 'LAWO-FONT';
      const ibisChecked = $('chkIbisUmlauts') ? $('chkIbisUmlauts').checked : true;
      const kurzMode = $('selKurztextMode') ? $('selKurztextMode').value : 'empty';

      const opts = {
        stripLine: $('chkStripLine') ? $('chkStripLine').checked : true,
        stripLinePrefix: $('chkStripLinePrefix') ? $('chkStripLinePrefix').checked : true,
        ibisUmlauts: (isCp850Format || state.parsed.format === 'CSV') ? false : ibisChecked,
        trim: $('chkTrim') ? $('chkTrim').checked : true,
        periodicMode: $('selPeriodicMode') ? $('selPeriodicMode').value : 'alternate',
        lineRegex: ($('inpLineRegex')?.value || '').trim() || '^[A-Za-z]?\\d{1,4}[A-Za-z]?$',
        lineMaxX: parseInt($('inpLineMaxX')?.value ?? '16', 10) || 16
      };

      const sortedZnrs = [...znrSet].sort((a, b) => a - b);

      const smallLineSigns = state.parsed.signs.filter(s =>
        s.addr !== frontAddr && s.addr !== sideAddr && s.width > 0 && s.width <= 40
      );

      const getSmallSignLine = znr => {
        for (const s of smallLineSigns) {
          const rec = s.records.get(znr);
          if (!rec || !rec.blocks) continue;
          const txts = rec.blocks
            .filter(b => b.type === 'text')
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map(b => b.text.trim())
            .filter(Boolean);
          if (txts.length === 1 && txts[0].length <= 8) return txts[0];
          if (txts.length === 2 && txts.every(t => /^\d{1,4}$/.test(t))) return txts.join('/');
        }
        return '';
      };

      const getSignLineRecordText = (sign, znr) => {
        if (!sign || !sign.lineRecords) return '';
        const rec = sign.lineRecords.get(znr);
        if (!rec || !rec.blocks) return '';
        return rec.blocks
          .filter(b => b.type === 'text')
          .map(b => b.text.trim())
          .filter(Boolean)
          .join(' ');
      };

      // Direkt-Import aus CSV behält Originalzellen bei, sofern nicht aktiv umkonfiguriert
      if (state.parsed.format === 'CSV' && state.parsed.csvRowsMeta) {
        state.rows = sortedZnrs.map(znr => {
          const metaRow = state.parsed.csvRowsMeta.get(znr) || { znr, side: '', front: '', line: '', kurztext: '' };
          let frontVal = opts.ibisUmlauts || ibisChecked ? (ibisChecked ? convertIbisUmlauts(metaRow.front) : metaRow.front) : metaRow.front;
          let sideVal = ibisChecked ? convertIbisUmlauts(metaRow.side) : metaRow.side;
          if (opts.trim) {
            frontVal = frontVal.trim();
            sideVal = sideVal.trim();
          }
          const autoKurz = kurzMode !== 'empty'
            ? generateKurztext(frontVal, sideVal, metaRow.line, kurzMode)
            : (metaRow.kurztext || '');
          const row = {
            znr,
            line: metaRow.line || '',
            kurztext: autoKurz,
            side: sideVal,
            front: frontVal,
            sideBmp: false,
            frontBmp: false,
            frontBmps: [],
            sideBmps: [],
            frontPhases: Math.max(1, (frontVal.match(/\n/g) || []).length + 1),
            sidePhases: Math.max(1, (sideVal.match(/\n/g) || []).length + 1),
            isPeriodic: frontVal.includes('\n') || sideVal.includes('\n'),
            _edited: true,
            warnings: []
          };
          computeRowWarnings(row);
          return row;
        });
      } else {
        state.rows = sortedZnrs.map(znr => {
          const smallLine = getSmallSignLine(znr);
          const tableLine = getSignLineRecordText(frontSign, znr) || getSignLineRecordText(sideSign, znr);
          const hint = smallLine || tableLine;

          const fData = extractDisplayData(frontSign ? frontSign.records.get(znr) : null, opts, hint);
          const sData = extractDisplayData(sideSign ? sideSign.records.get(znr) : null, opts, fData.line || hint);
          const finalLine = fData.line || sData.line || smallLine || '';
          const kurztext = generateKurztext(fData.text, sData.text, finalLine, kurzMode);

          const row = {
            znr,
            line: finalLine,
            kurztext,
            side: sData.text,
            front: fData.text,
            sideBmp: sData.hasBmp,
            frontBmp: fData.hasBmp,
            frontBmps: fData.bmps,
            sideBmps: sData.bmps,
            frontPhases: fData.phaseCount,
            sidePhases: sData.phaseCount,
            isPeriodic: fData.isPeriodic || sData.isPeriodic || fData.phaseCount > 1 || sData.phaseCount > 1,
            _edited: false,
            warnings: []
          };
          computeRowWarnings(row);
          return row;
        });
      }

      if (kurzMode !== 'empty' && $('chkShowKurztextCol') && !$('chkShowKurztextCol').checked) {
        $('chkShowKurztextCol').checked = true;
      }

      buildLineTelegrams(opts);
      buildSymbolIndex(frontAddr, sideAddr);
      refreshAllWarnings();

      if (state.rows.length > 0) {
        const hasCurrentLedZnr = state.rows.some(r => r.znr === state.led.znr);
        if (!hasCurrentLedZnr) {
          state.led.znr = state.rows[0].znr;
        }
      } else {
        state.led.znr = null;
      }

      renderStats();
      renderLineTelegrams();
      renderSymbols();
      renderTable();
      updateRawPreview();
      populateLedZnrSelect();
      if (state.led.open) {
        renderLedSimulator(false);
      }
    }

    // ============================================================
    // 4. 1-Bit BMP-Encoder, ZIP-Packer & 1-Klick Komplettpaket
    // ============================================================
    function getBmpPalette(theme) {
      if (theme === 'bw') {
        return {
          bgBgra: [0xFF, 0xFF, 0xFF, 0x00],
          fgBgra: [0x00, 0x00, 0x00, 0x00],
          bgCss: '#ffffff',
          fgCss: '#0f172a'
        };
      }
      if (theme === 'amber') {
        return {
          bgBgra: [0x00, 0x00, 0x00, 0x00],
          fgBgra: [0x00, 0xB0, 0xFF, 0x00],
          bgCss: '#090b10',
          fgCss: '#ffb000'
        };
      }
      return {
        bgBgra: [0x00, 0x00, 0x00, 0x00],
        fgBgra: [0xFF, 0xFF, 0xFF, 0x00],
        bgCss: '#090b10',
        fgCss: '#f8fafc'
      };
    }

    function encodeBmp1Bit(bmp, theme) {
      const pal = getBmpPalette(theme);
      const rowStride4 = ((bmp.width + 31) >> 5) * 4;
      const pixelDataSize = rowStride4 * bmp.height;
      const headerSize = 62;
      const fileSize = headerSize + pixelDataSize;

      const buf = new ArrayBuffer(fileSize);
      const view = new DataView(buf);
      const out = new Uint8Array(buf);

      out[0] = 0x42; // 'B'
      out[1] = 0x4D; // 'M'
      view.setUint32(2, fileSize, true);
      view.setUint32(6, 0, true);
      view.setUint32(10, headerSize, true);

      view.setUint32(14, 40, true);
      view.setInt32(18, bmp.width, true);
      view.setInt32(22, bmp.height, true);
      view.setUint16(26, 1, true);
      view.setUint16(28, 1, true);
      view.setUint32(30, 0, true);
      view.setUint32(34, pixelDataSize, true);
      view.setInt32(38, 2835, true);
      view.setInt32(42, 2835, true);
      view.setUint32(46, 2, true);
      view.setUint32(50, 2, true);

      out.set(pal.bgBgra, 54);
      out.set(pal.fgBgra, 58);

      const remBits = bmp.width & 7;
      const lastMask = remBits === 0 ? 0xFF : ((0xFF << (8 - remBits)) & 0xFF);

      for (let y = 0; y < bmp.height; y++) {
        const srcOff = y * bmp.bytesPerRow;
        const dstOff = headerSize + (bmp.height - 1 - y) * rowStride4;
        for (let b = 0; b < bmp.bytesPerRow; b++) {
          const val = bmp.data[srcOff + b];
          out[dstOff + b] = (b === bmp.bytesPerRow - 1) ? (val & lastMask) : val;
        }
      }
      return out;
    }

    function renderBmpToCanvas(bmp, theme, scale = 1) {
      const pal = getBmpPalette(theme);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width * scale;
      canvas.height = bmp.height * scale;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = pal.bgCss;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = pal.fgCss;
      for (let y = 0; y < bmp.height; y++) {
        const rowOff = y * bmp.bytesPerRow;
        for (let x = 0; x < bmp.width; x++) {
          const bit = (bmp.data[rowOff + (x >> 3)] >> (7 - (x & 7))) & 1;
          if (bit) {
            ctx.fillRect(x * scale, y * scale, scale, scale);
          }
        }
      }
      return canvas;
    }

    function getSymbolUniqueZnrs(sym) {
      return [...new Set(sym.usages.map(u => u.znr))].sort((a, b) => a - b);
    }

    function makeSymbolFileName(sym, ext, specificZnr = null) {
      const effBmp = getEffectiveBmpName(sym);
      const finalName = ext === 'bmp' ? effBmp : effBmp.replace(/\.bmp$/i, `.${ext}`);
      if (specificZnr !== null) {
        return `ZNR_${specificZnr}_${finalName}`;
      }
      return finalName;
    }

    function downloadSingleBmp(sym, specificZnr = null) {
      const theme = $('selBmpTheme')?.value || 'led_white';
      const bytes = encodeBmp1Bit(sym, theme);
      const fname = makeSymbolFileName(sym, 'bmp', specificZnr);
      triggerBlobDownload(new Blob([bytes], { type: 'image/bmp' }), fname);
      showToast(`Bitmap gespeichert: ${fname}`);
    }

    function downloadSinglePng(sym, specificZnr = null) {
      const theme = $('selBmpTheme')?.value || 'led_white';
      const canvas = renderBmpToCanvas(sym, theme, 1);
      const fname = makeSymbolFileName(sym, 'png', specificZnr);
      canvas.toBlob(blob => {
        if (!blob) return;
        triggerBlobDownload(blob, fname);
        showToast(`PNG (1:1) gespeichert: ${fname}`);
      }, 'image/png');
    }

    const CRC32_TABLE = (() => {
      const t = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
          c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        t[i] = c >>> 0;
      }
      return t;
    })();

    function crc32(bytes) {
      let c = 0xFFFFFFFF;
      for (let i = 0; i < bytes.length; i++) {
        c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    }

    function buildZip(entries) {
      const enc = new TextEncoder();
      const localParts = [];
      const centralParts = [];
      let offset = 0;

      for (const entry of entries) {
        const nameBytes = enc.encode(entry.name);
        const data = entry.data;
        const crc = crc32(data);

        const lfh = new Uint8Array(30 + nameBytes.length);
        const lv = new DataView(lfh.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true);
        lv.setUint16(8, 0, true);
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0x5821, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, data.length, true);
        lv.setUint32(22, data.length, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        lfh.set(nameBytes, 30);

        localParts.push(lfh, data);

        const cdh = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(cdh.buffer);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0x5821, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, data.length, true);
        cv.setUint32(24, data.length, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        cdh.set(nameBytes, 46);

        centralParts.push(cdh);
        offset += lfh.length + data.length;
      }

      const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
      const eocd = new Uint8Array(22);
      const ev = new DataView(eocd.buffer);
      ev.setUint32(0, 0x06054b50, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, entries.length, true);
      ev.setUint16(10, entries.length, true);
      ev.setUint32(12, cdSize, true);
      ev.setUint32(16, offset, true);
      ev.setUint16(20, 0, true);

      return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
    }

    function appendSymbolBmpEntries(entries, theme, mode) {
      const addedNames = new Set(entries.map(e => e.name));
      const uniqueZipPath = path => {
        if (!addedNames.has(path)) {
          addedNames.add(path);
          return path;
        }
        let n = 2;
        while (true) {
          const candidate = path.replace(/(\.[^.]+)$/, `_${n}$1`);
          if (!addedNames.has(candidate)) {
            addedNames.add(candidate);
            return candidate;
          }
          n++;
        }
      };

      let bmpCount = 0;
      for (const sym of state.symbols) {
        const bmpBytes = encodeBmp1Bit(sym, theme);
        const znrs = getSymbolUniqueZnrs(sym);
        if (mode === 'per_znr' && znrs.length > 0) {
          for (const znr of znrs) {
            const zipPath = uniqueZipPath(`Symbols/${makeSymbolFileName(sym, 'bmp', znr)}`);
            entries.push({ name: zipPath, data: bmpBytes });
            bmpCount++;
          }
        } else {
          const zipPath = uniqueZipPath(`Symbols/${makeSymbolFileName(sym, 'bmp', null)}`);
          entries.push({ name: zipPath, data: bmpBytes });
          bmpCount++;
        }
      }
      return bmpCount;
    }

    function downloadAllSymbolsZip() {
      if (!state.symbols.length) return;
      const theme = $('selBmpTheme')?.value || 'led_white';
      const mode = $('selBmpZipMode')?.value || 'custom';
      const base = getCleanBaseName();

      const entries = [];
      const bmpCount = appendSymbolBmpEntries(entries, theme, mode);

      const mapCsvText = '\uFEFF' + buildSymbolMapCsv(mode);
      entries.push({
        name: 'symbole_mapping.csv',
        data: new TextEncoder().encode(mapCsvText)
      });

      const zipBlob = buildZip(entries);
      const zipName = `${base}_symbole_bmp.zip`;
      triggerBlobDownload(zipBlob, zipName);
      showToast(`ZIP gespeichert: ${zipName} (${bmpCount} Bitmaps in Symbols/ + Mapping-CSV)`);
    }

    function buildProjectInfoTxt() {
      const { format, meta, signs, fonts } = state.parsed;
      const warnCount = state.rows.filter(r => r.warnings && r.warnings.length > 0).length;
      const lines = [
        `NTD & MO1 -> iCenter CSV & LED Studio (${APP_VERSION})`,
        `==========================================================`,
        `Quelldatei        : ${state.fileName}`,
        `Erkanntes Format  : ${format}`,
        `Fahrzeug / Projekt: ${meta.vehicle || '-'}`,
        `Betrieb / DB      : ${meta.db || '-'}`,
        `System / Programm : ${meta.prog || '-'}`,
        `Quelldatum        : ${meta.date || '-'}`,
        `Exportiert am     : ${new Date().toLocaleString('de-CH')}`,
        ``,
        `Statistik:`,
        `  - Ziele gesamt          : ${state.rows.length}`,
        `  - Ziele mit Linie       : ${state.rows.filter(r => r.line).length}`,
        `  - Zweizeilige Ziele ($$): ${state.rows.filter(r => r.front.includes('$$') || r.side.includes('$$')).length}`,
        `  - Wechselziele          : ${state.rows.filter(r => r.isPeriodic).length}`,
        `  - Separate Linien-Telegr: ${state.lineTelegrams.length}`,
        `  - Extrahierte Symbole   : ${state.symbols.length}`,
        `  - Prüfhinweise (Warn.)  : ${warnCount}`,
        ``,
        `Anzeigen im Datensatz (${signs.length}):`
      ];

      for (const s of signs) {
        const dim = (s.height && s.width) ? `${s.height}x${s.width} px` : 'Größe n/a';
        lines.push(`  - Adr. ${s.addr} (${s.name}): ${dim} | ${s.records.size} Ziele | ${s.lineRecords ? s.lineRecords.size : 0} Linien`);
      }

      const fontList = Object.values(fonts || {});
      if (fontList.length > 0) {
        lines.push('', `Eingebettete / Referenziere Fonts (${fontList.length}):`);
        for (const f of fontList) {
          const gCnt = f.glyphs ? f.glyphs.size : 0;
          lines.push(`  - Slot ${f.index}: ${f.name} (Höhe ${f.height || '?'} px${gCnt ? `, ${gCnt} Glyphen dekodiert` : ''})`);
        }
      }

      if (warnCount > 0) {
        lines.push('', `Zeilen mit Prüfhinweisen (${warnCount}):`);
        for (const r of state.rows) {
          if (r.warnings && r.warnings.length > 0) {
            lines.push(`  - ZNR ${r.znr}: ${r.warnings.join(', ')}`);
          }
        }
      }

      return lines.join('\r\n') + '\r\n';
    }

    function downloadFullPackageZip() {
      if (!state.parsed) return;
      const base = getCleanBaseName();
      const theme = $('selBmpTheme')?.value || 'led_white';
      const mode = $('selBmpZipMode')?.value || 'custom';
      const entries = [];

      entries.push({
        name: `${base}_icenter.csv`,
        data: encodeTextToBytes(buildCsv1())
      });

      entries.push({
        name: `${base}_linien.csv`,
        data: encodeTextToBytes(buildCsv2())
      });

      if (state.lineTelegrams.length > 0) {
        entries.push({
          name: `${base}_linientelegramme.csv`,
          data: encodeTextToBytes(buildLineTelegramsCsv())
        });
      }

      let bmpCount = 0;
      if (state.symbols.length > 0) {
        entries.push({
          name: 'symbole_mapping.csv',
          data: new TextEncoder().encode('\uFEFF' + buildSymbolMapCsv(mode))
        });
        bmpCount = appendSymbolBmpEntries(entries, theme, mode);
      }

      entries.push({
        name: 'projekt_info.txt',
        data: new TextEncoder().encode('\uFEFF' + buildProjectInfoTxt())
      });

      const zipBlob = buildZip(entries);
      const zipName = `${base}_komplettpaket.zip`;
      triggerBlobDownload(zipBlob, zipName);
      showToast(`Komplettpaket gespeichert: ${zipName} (${entries.length} Dateien, davon ${bmpCount} Bitmaps)`);
    }

    // ============================================================
    // 5. Echter LED-Matrix-Live-Simulator & Block-Inspektor
    // ============================================================
    function getLedColorPalette(colorMode) {
      if (colorMode === 'white') {
        return { bg: '#05080f', off: '#111827', on: '#f1f5f9', core: '#ffffff' };
      }
      if (colorMode === 'green') {
        return { bg: '#050906', off: '#101c13', on: '#84cc16', core: '#bef264' };
      }
      return { bg: '#06080e', off: '#131926', on: '#ffb000', core: '#ffe082' };
    }

    function drawBuiltinChar(buf, W, H, x0, y0, ch, scale) {
      const cp = ch.charCodeAt(0);
      const rows = BUILTIN_5X7[cp]
        || BUILTIN_5X7[ch.toUpperCase().charCodeAt(0)]
        || BUILTIN_5X7[63];
      if (!rows) return 5 * scale + scale;

      for (let ry = 0; ry < 7; ry++) {
        const mask = rows[ry] || 0;
        for (let rx = 0; rx < 5; rx++) {
          if ((mask >> (4 - rx)) & 1) {
            for (let sy = 0; sy < scale; sy++) {
              const py = y0 + ry * scale + sy;
              if (py < 0 || py >= H) continue;
              for (let sx = 0; sx < scale; sx++) {
                const px = x0 + rx * scale + sx;
                if (px >= 0 && px < W) {
                  buf[py * W + px] = 1;
                }
              }
            }
          }
        }
      }
      const charW = ch === ' ' ? 3 * scale : 5 * scale;
      return charW + scale;
    }

    function measureAndDrawTextBlock(buf, W, H, blk, font, format, scrollTick, ibisFallback) {
      const rawText = blk.text || '';
      const hasGlyphs = Boolean(font && font.glyphs && font.glyphs.size > 0);
      const textForFallback = (!hasGlyphs && ibisFallback && format === 'NTD')
        ? convertIbisUmlauts(rawText)
        : rawText;

      // Fallback-Skalierung: bei einzeiligen Anzeigen >= 16 px Höhe und fehlendem Binärfont auf 2x (10x14) skalieren
      const fallbackScale = (!hasGlyphs && (font?.height >= 14 || (!font && H >= 16 && blk.y <= 3 && H <= 26))) ? 2 : 1;

      const lookupGlyph = ch => {
        if (!hasGlyphs) return null;
        if (format === 'MO1' || format === 'LAWO-FONT') {
          const cp850 = CP850_REVERSE.get(ch);
          if (cp850 !== undefined && font.glyphs.has(cp850)) return font.glyphs.get(cp850);
        }
        const winByte = charToWin1252Byte(ch);
        if (font.glyphs.has(winByte)) return font.glyphs.get(winByte);
        const ascii = ch.charCodeAt(0);
        return font.glyphs.get(ascii) || null;
      };

      // Gesamtbreite des Strings für Lauftext-Berechnung messen
      let totalWidth = 0;
      const iterStr = hasGlyphs ? rawText : textForFallback;
      for (let i = 0; i < iterStr.length; i++) {
        const g = lookupGlyph(iterStr[i]);
        if (g) {
          totalWidth += g.advance;
        } else {
          totalWidth += (iterStr[i] === ' ' ? 3 * fallbackScale : 5 * fallbackScale) + fallbackScale;
        }
      }

      const clipLeft = blk.isScroll ? blk.x : 0;
      let drawX = blk.x;
      if (blk.isScroll && totalWidth > 0) {
        const availW = Math.max(24, W - clipLeft);
        const cycle = totalWidth + availW;
        drawX = W - ((scrollTick * 2) % cycle);
      }

      for (let i = 0; i < iterStr.length; i++) {
        const ch = iterStr[i];
        const g = lookupGlyph(ch);
        if (g && g.bmp) {
          if (g.hasLit) {
            for (let gy = 0; gy < g.bmp.height; gy++) {
              const py = blk.y + gy;
              if (py < 0 || py >= H) continue;
              const rowOff = gy * g.bmp.bytesPerRow;
              for (let gx = 0; gx < g.bmp.width; gx++) {
                const px = drawX + gx;
                if (px < clipLeft || px < 0 || px >= W) continue;
                const bit = (g.bmp.data[rowOff + (gx >> 3)] >> (7 - (gx & 7))) & 1;
                if (bit) buf[py * W + px] = 1;
              }
            }
          }
          drawX += g.advance;
        } else {
          if (blk.isScroll) {
            // Mit ClipLeft zeichnen
            const tempBuf = new Uint8Array(W * H);
            const adv = drawBuiltinChar(tempBuf, W, H, drawX, blk.y, ch, fallbackScale);
            for (let py = 0; py < H; py++) {
              for (let px = Math.max(0, clipLeft); px < W; px++) {
                if (tempBuf[py * W + px]) buf[py * W + px] = 1;
              }
            }
            drawX += adv;
          } else {
            drawX += drawBuiltinChar(buf, W, H, drawX, blk.y, ch, fallbackScale);
          }
        }
      }
    }

    function drawBmpOnMatrix(buf, W, H, x0, y0, bmp) {
      if (!bmp) return;
      for (let y = 0; y < bmp.height; y++) {
        const py = y0 + y;
        if (py < 0 || py >= H) continue;
        const rowOff = y * bmp.bytesPerRow;
        for (let x = 0; x < bmp.width; x++) {
          const px = x0 + x;
          if (px < 0 || px >= W) continue;
          const bit = (bmp.data[rowOff + (x >> 3)] >> (7 - (x & 7))) & 1;
          if (bit) buf[py * W + px] = 1;
        }
      }
    }

    function countRecordPhases(record) {
      if (!record || !Array.isArray(record.blocks) || record.blocks.length === 0) return 1;
      let phases = 1;
      let seenContentInPhase = false;
      for (const blk of record.blocks) {
        if (blk.type === 'delete') {
          if (seenContentInPhase) {
            phases++;
            seenContentInPhase = false;
          }
        } else if (blk.type === 'text' || blk.type === 'bmp') {
          seenContentInPhase = true;
        }
      }
      return Math.max(1, seenContentInPhase ? phases : phases - 1);
    }

    function renderRecordToPixelBuffer(sign, record, targetPhase, scrollTick) {
      const W = sign.width >= 16 ? sign.width : (sign.addr === 2 ? 112 : 160);
      const H = sign.height >= 7 ? sign.height : (sign.addr === 2 ? 16 : 19);
      const buf = new Uint8Array(W * H);

      if (!record || !Array.isArray(record.blocks) || record.blocks.length === 0) {
        return { W, H, buf, totalPhases: 1, hasScroll: false };
      }

      const totalPhases = countRecordPhases(record);
      const effPhase = targetPhase % totalPhases;
      const ibisFallback = $('chkIbisUmlauts') ? $('chkIbisUmlauts').checked : true;
      const format = state.parsed ? state.parsed.format : 'NTD';

      // Sequenzielle Ausführung bis effPhase (unterstützt partielle GORBA Delete-Rechtecke!)
      let curPhase = 0;
      let seenContent = false;
      let hasScroll = false;

      for (const blk of record.blocks) {
        if (blk.type === 'delete') {
          if (seenContent) {
            if (curPhase >= effPhase) break;
            curPhase++;
            seenContent = false;
          }
          const hasRect = typeof blk.x1 === 'number' && typeof blk.x2 === 'number' && (blk.x2 > blk.x1 || blk.y2 > blk.y1);
          if (hasRect) {
            const xMin = Math.max(0, Math.min(blk.x1, blk.x2));
            const xMax = Math.min(W - 1, Math.max(blk.x1, blk.x2));
            const yMin = Math.max(0, Math.min(blk.y1 ?? 0, blk.y2 ?? (H - 1)));
            const yMax = Math.min(H - 1, Math.max(blk.y1 ?? 0, blk.y2 ?? (H - 1)));
            for (let py = yMin; py <= yMax; py++) {
              for (let px = xMin; px <= xMax; px++) {
                buf[py * W + px] = 0;
              }
            }
          } else {
            buf.fill(0);
          }
          continue;
        }

        if (blk.type === 'text') {
          seenContent = true;
          if (blk.isScroll && curPhase === effPhase) hasScroll = true;
          const font = (sign.fonts && sign.fonts[blk.fontIdx])
            || (state.parsed.fonts && state.parsed.fonts[blk.fontIdx])
            || null;
          measureAndDrawTextBlock(buf, W, H, blk, font, format, scrollTick, ibisFallback);
        } else if (blk.type === 'bmp' && blk.bmp) {
          seenContent = true;
          drawBmpOnMatrix(buf, W, H, blk.x, blk.y, blk.bmp);
        }
      }

      return { W, H, buf, totalPhases, hasScroll };
    }

    function paintLedCanvas(canvas, W, H, buf, zoom, colorMode) {
      const pal = getLedColorPalette(colorMode);
      const cw = W * zoom;
      const ch = H * zoom;
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;

      const ctx = canvas.getContext('2d');
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, cw, ch);

      const dot = Math.max(2, zoom - 1);

      // Inaktive LED-Matrixpunkte
      ctx.fillStyle = pal.off;
      for (let y = 0; y < H; y++) {
        const py = y * zoom;
        for (let x = 0; x < W; x++) {
          if (!buf[y * W + x]) {
            ctx.fillRect(x * zoom, py, dot, dot);
          }
        }
      }

      // Aktive leuchtende LED-Punkte
      ctx.fillStyle = pal.on;
      for (let y = 0; y < H; y++) {
        const py = y * zoom;
        for (let x = 0; x < W; x++) {
          if (buf[y * W + x]) {
            ctx.fillRect(x * zoom, py, dot, dot);
          }
        }
      }

      // Heller LED-Kern ab Zoom 4x für realistische Leuchtwirkung
      if (zoom >= 4) {
        ctx.fillStyle = pal.core;
        const offset = 1;
        const coreSize = Math.max(1, dot - 2);
        for (let y = 0; y < H; y++) {
          const py = y * zoom + offset;
          for (let x = 0; x < W; x++) {
            if (buf[y * W + x]) {
              ctx.fillRect(x * zoom + offset, py, coreSize, coreSize);
            }
          }
        }
      }
    }

    function populateLedZnrSelect() {
      const sel = $('selLedZnr');
      if (!sel) return;
      if (!state.rows.length) {
        sel.innerHTML = '<option value="">— Keine Ziele —</option>';
        return;
      }

      sel.innerHTML = state.rows.map(r => {
        const preview = (r.front || r.side || '').replace(/\n/g, ' / ').replace(/\$\$/g, ' · ');
        const shortTxt = preview.length > 26 ? preview.slice(0, 26) + '…' : preview;
        const linePrefix = r.line ? `[${r.line}] ` : '';
        return `<option value="${r.znr}">ZNR ${r.znr} — ${escHtml(linePrefix + (shortTxt || '(Grafik/Leer)'))}</option>`;
      }).join('');

      if (state.led.znr !== null) {
        sel.value = String(state.led.znr);
      }
    }

    function getEffectiveSignRecord(sign, znr, row) {
      const frontAddr = parseInt($('selFront')?.value ?? '1', 10);
      const sideAddr = parseInt($('selSide')?.value ?? '2', 10);

      if (row && row._edited) {
        if (sign.addr === frontAddr) {
          return { record: synthesizeBlocksFromText(row.front, row.line, sign.height || 19), isLiveEdit: true };
        }
        if (sign.addr === sideAddr) {
          return { record: synthesizeBlocksFromText(row.side, row.line, sign.height || 16), isLiveEdit: true };
        }
      }
      return { record: sign.records.get(znr) || null, isLiveEdit: false };
    }

    function buildBlockInspectorText(znr, row) {
      if (!state.parsed) return '';
      const lines = [
        `=== BLOCK-INSPEKTOR: ZNR ${znr}${row && row.line ? ` (Erkannte Linie: "${row.line}")` : ''} ===`
      ];

      for (const sign of state.parsed.signs) {
        const { record, isLiveEdit } = getEffectiveSignRecord(sign, znr, row);
        const dim = (sign.height && sign.width) ? `${sign.height}×${sign.width} px` : 'Auto-Maße';
        if (!record || !record.blocks || record.blocks.length === 0) {
          lines.push(`\n[Adr. ${sign.addr} — ${sign.name} (${dim})] : (kein Datensatz für ZNR ${znr})`);
          continue;
        }
        const phCnt = countRecordPhases(record);
        lines.push(
          `\n[Adr. ${sign.addr} — ${sign.name} (${dim})] : ${record.blocks.length} Blöcke | Periodic=${Boolean(record.isPeriodic)} | Phasen=${phCnt}${isLiveEdit ? ' | LIVE-EDIT' : ''}`
        );

        record.blocks.forEach((b, idx) => {
          const num = String(idx + 1).padStart(2, '0');
          if (b.type === 'text') {
            const font = (sign.fonts && sign.fonts[b.fontIdx])
              || (state.parsed.fonts && state.parsed.fonts[b.fontIdx]);
            const fLabel = font ? `Font ${b.fontIdx} (${font.name}, H=${font.height}px)` : `Font ${b.fontIdx ?? 0}`;
            const kind = b.isScroll ? 'SCROLL' : 'TEXT  ';
            const rawFlags = typeof b.b3 === 'number'
              ? ` [m=0x${(b.marker ?? 0).toString(16).toUpperCase().padStart(2, '0')}, b3=0x${b.b3.toString(16).toUpperCase().padStart(2, '0')}]`
              : '';
            lines.push(`  #${num} ${kind} @ (x=${String(b.x).padStart(3)}, y=${String(b.y).padStart(2)}) | ${fLabel}${rawFlags} | "${b.text}"`);
          } else if (b.type === 'bmp') {
            const bw = b.bmp ? `${b.bmp.width}×${b.bmp.height}px` : 'n/a';
            const addrHex = typeof b.addr === 'number' ? `0x${b.addr.toString(16).toUpperCase()}` : '';
            lines.push(`  #${num} BITMAP @ (x=${String(b.x).padStart(3)}, y=${String(b.y).padStart(2)}) | ${bw} ${addrHex} ${b.label ? `[${b.label}]` : ''}`);
          } else if (b.type === 'delete') {
            const rect = typeof b.x1 === 'number' ? `Bereich x=${b.x1}..${b.x2}, y=${b.y1}..${b.y2}` : 'Vollbild-Seitenwechsel';
            lines.push(`  #${num} DELETE | ${rect}`);
          }
        });
      }
      return lines.join('\n');
    }

    function renderLedSimulator(onlyCanvasUpdate = false) {
      if (!state.parsed || !state.led.open) return;
      const container = $('ledCanvasesContainer');
      if (!container) return;

      const znr = state.led.znr;
      const row = state.rows.find(r => r.znr === znr) || null;
      const zoom = parseInt($('selLedZoom')?.value ?? '4', 10) || 4;
      const colorMode = $('selLedColor')?.value || 'amber';
      const phaseSel = $('selLedPhase')?.value || 'auto';
      const activePhase = phaseSel === 'auto' ? state.led.phaseTick : (parseInt(phaseSel, 10) || 0);

      let maxPhasesAcrossSigns = 1;
      let anyScroll = false;

      const signRenders = state.parsed.signs.map(sign => {
        const { record, isLiveEdit } = getEffectiveSignRecord(sign, znr, row);
        const res = renderRecordToPixelBuffer(sign, record, activePhase, state.led.scrollTick);
        if (res.totalPhases > maxPhasesAcrossSigns) maxPhasesAcrossSigns = res.totalPhases;
        if (res.hasScroll) anyScroll = true;
        return { sign, record, isLiveEdit, ...res };
      });

      state.led.maxPhases = maxPhasesAcrossSigns;
      state.led.hasActiveScroll = anyScroll;

      // Phasen-Dropdown dynamisch anpassen, falls Ziel mehr als 3 Phasen besitzt
      const selPhaseEl = $('selLedPhase');
      if (selPhaseEl && !onlyCanvasUpdate) {
        const prevVal = selPhaseEl.value || 'auto';
        const phaseCountForUi = Math.max(2, maxPhasesAcrossSigns);
        let optsHtml = `<option value="auto">Auto-Wechsel (2s)${maxPhasesAcrossSigns > 1 ? ` [${(activePhase % maxPhasesAcrossSigns) + 1}/${maxPhasesAcrossSigns}]` : ''}</option>`;
        for (let p = 0; p < phaseCountForUi; p++) {
          optsHtml += `<option value="${p}">Phase ${p + 1}</option>`;
        }
        selPhaseEl.innerHTML = optsHtml;
        selPhaseEl.value = (prevVal === 'auto' || parseInt(prevVal, 10) < phaseCountForUi) ? prevVal : 'auto';
      } else if (selPhaseEl && selPhaseEl.value === 'auto' && maxPhasesAcrossSigns > 1) {
        const firstOpt = selPhaseEl.options[0];
        if (firstOpt) {
          firstOpt.textContent = `Auto-Wechsel (2s) [${(activePhase % maxPhasesAcrossSigns) + 1}/${maxPhasesAcrossSigns}]`;
        }
      }

      if (!onlyCanvasUpdate || container.children.length !== signRenders.length) {
        container.innerHTML = '';
        signRenders.forEach((sr, idx) => {
          const card = document.createElement('div');
          card.className = 'led-sign-card flex flex-col gap-2';

          const phaseInfo = sr.totalPhases > 1
            ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">Phase ${(activePhase % sr.totalPhases) + 1}/${sr.totalPhases}</span>`
            : '';
          const scrollInfo = sr.hasScroll
            ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">Lauftext</span>`
            : '';
          const editInfo = sr.isLiveEdit
            ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">Live-Edit</span>`
            : '';

          const header = document.createElement('div');
          header.className = 'flex flex-wrap items-center justify-between gap-2 text-xs';
          header.innerHTML = `
            <div class="flex items-center gap-2">
              <span class="font-mono font-semibold text-cyan-300">Adr. ${sr.sign.addr}</span>
              <span class="font-medium text-slate-200">${escHtml(sr.sign.name)}</span>
              <span class="font-mono text-[11px] text-slate-400">${sr.H}×${sr.W} px</span>
            </div>
            <div class="flex items-center gap-1.5" data-led-card-badges="${idx}">
              ${editInfo}${scrollInfo}${phaseInfo}
            </div>
          `;

          const bezel = document.createElement('div');
          bezel.className = 'led-bezel';
          const canvas = document.createElement('canvas');
          canvas.className = 'led-canvas pixelated block';
          canvas.dataset.ledCanvasIdx = String(idx);
          paintLedCanvas(canvas, sr.W, sr.H, sr.buf, zoom, colorMode);
          bezel.appendChild(canvas);

          card.append(header, bezel);
          container.appendChild(card);
        });
      } else {
        signRenders.forEach((sr, idx) => {
          const canvas = container.querySelector(`canvas[data-led-canvas-idx="${idx}"]`);
          if (canvas) paintLedCanvas(canvas, sr.W, sr.H, sr.buf, zoom, colorMode);
          const badgeBox = container.querySelector(`[data-led-card-badges="${idx}"]`);
          if (badgeBox) {
            const phaseInfo = sr.totalPhases > 1
              ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">Phase ${(activePhase % sr.totalPhases) + 1}/${sr.totalPhases}</span>`
              : '';
            const scrollInfo = sr.hasScroll
              ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">Lauftext</span>`
              : '';
            const editInfo = sr.isLiveEdit
              ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">Live-Edit</span>`
              : '';
            badgeBox.innerHTML = `${editInfo}${scrollInfo}${phaseInfo}`;
          }
        });
      }

      const detailsBox = $('ledDetailsBox');
      const showDetails = $('chkLedDetails')?.checked;
      if (detailsBox) {
        detailsBox.classList.toggle('hidden', !showDetails);
        if (showDetails && !onlyCanvasUpdate) {
          detailsBox.textContent = buildBlockInspectorText(znr, row);
        }
      }
    }

    function ensureLedTimer() {
      if (state.led.timerId) clearInterval(state.led.timerId);
      state.led.lastPhaseSwitch = Date.now();
      state.led.timerId = setInterval(() => {
        if (!state.led.open || !state.led.playing || !state.parsed) return;
        const now = Date.now();
        let needsPaint = false;

        if (state.led.hasActiveScroll) {
          state.led.scrollTick++;
          needsPaint = true;
        }

        const isAutoPhase = ($('selLedPhase')?.value || 'auto') === 'auto';
        if (isAutoPhase && state.led.maxPhases > 1 && now - state.led.lastPhaseSwitch >= 2000) {
          state.led.phaseTick = (state.led.phaseTick + 1) % state.led.maxPhases;
          state.led.lastPhaseSwitch = now;
          needsPaint = true;
        }

        if (needsPaint) {
          renderLedSimulator(true);
        }
      }, 85);
    }

    function openLedForZnr(znr, scrollIntoView = false) {
      if (!state.parsed) return;
      state.led.open = true;
      if (znr !== null && znr !== undefined) {
        state.led.znr = znr;
      } else if (state.led.znr === null && state.rows.length > 0) {
        state.led.znr = state.rows[0].znr;
      }
      state.led.phaseTick = 0;
      state.led.scrollTick = 0;
      state.led.lastPhaseSwitch = Date.now();

      $('ledPreviewSection')?.classList.remove('hidden');
      if ($('selLedZnr') && state.led.znr !== null) {
        $('selLedZnr').value = String(state.led.znr);
      }
      renderLedSimulator(false);
      renderTable();
      if (scrollIntoView) {
        $('ledPreviewSection')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function toggleLedSection(forceState) {
      const next = typeof forceState === 'boolean' ? forceState : !state.led.open;
      state.led.open = next;
      $('ledPreviewSection')?.classList.toggle('hidden', !next);
      if (next) {
        if (state.led.znr === null && state.rows.length > 0) {
          state.led.znr = state.rows[0].znr;
        }
        renderLedSimulator(false);
      }
      renderTable();
    }

    function stepLedZnr(delta) {
      if (!state.rows.length) return;
      const idx = state.rows.findIndex(r => r.znr === state.led.znr);
      const nextIdx = idx === -1 ? 0 : (idx + delta + state.rows.length) % state.rows.length;
      state.led.znr = state.rows[nextIdx].znr;
      state.led.phaseTick = 0;
      state.led.scrollTick = 0;
      state.led.lastPhaseSwitch = Date.now();
      if ($('selLedZnr')) $('selLedZnr').value = String(state.led.znr);
      renderLedSimulator(false);
      renderTable();
    }

    // ============================================================
    // 6. Stapel-Bearbeitung (Suchen/Ersetzen & Smart-Case)
    // ============================================================
    function smartConvertWord(word, isFirstWord) {
      if (!word) return word;
      // Trennzeichen am Anfang/Ende bewahren (z. B. Klammern, Schrägstriche, Anführungszeichen)
      const m = word.match(/^([("'«„\/+\-]*)(.*?)([)"'»“.,;:!?\/+\-]*)$/);
      if (!m) return word;
      const [, lead, core, trail] = m;
      if (!core) return word;

      const upperCore = core.toUpperCase();
      // Geschützte ÖV-Abkürzungen oder Linien-Codes (z. B. SBB, CFF, EPFL, P+R, EV1, N12, S15)
      if (PROTECTED_ACRONYMS.has(upperCore) || /^(?:EV|N|S|R|L|U|T)\d{1,3}[A-Z]?$/i.test(core)) {
        return lead + upperCore + trail;
      }

      // Französische Apostrophe wie L'ISLE, D'OUCHY
      if (/^[LDNQSJCT]'(.+)$/i.test(core)) {
        const prefix = core.slice(0, 2);
        const rest = core.slice(2);
        const pNorm = (!isFirstWord && /^[dn]$/i.test(prefix[0]))
          ? prefix.toLowerCase()
          : (prefix[0].toUpperCase() + "'");
        return lead + pNorm + smartConvertWord(rest, true) + trail;
      }

      // Bindestrich-Ortsnamen wie VILLARS-SUR-GLÂNE, ST-GALL
      if (core.includes('-')) {
        const parts = core.split('-').map((part, idx) => smartConvertWord(part, isFirstWord && idx === 0));
        return lead + parts.join('-') + trail;
      }

      // Schrägstrich-Kombinationen wie GARE/SBB oder BHF/POST
      if (core.includes('/')) {
        const parts = core.split('/').map(part => smartConvertWord(part, true));
        return lead + parts.join('/') + trail;
      }

      const lowerCore = core.toLowerCase();
      if (!isFirstWord && LOWERCASE_PARTICLES.has(lowerCore)) {
        return lead + lowerCore + trail;
      }

      return lead + lowerCore.charAt(0).toUpperCase() + lowerCore.slice(1) + trail;
    }

    function smartTitleCaseText(text) {
      if (!text) return text;
      // Nur Zeilen/Segmente umwandeln, die überwiegend in GROSSBUCHSTABEN stehen
      return text.split('\n').map(phase => {
        return phase.split('$$').map(seg => {
          const letters = seg.replace(/[^A-Za-zÀ-ÿ]/g, '');
          if (letters.length < 2) return seg;
          const upperLetters = letters.replace(/[^A-ZÀ-ÖØ-Þ]/g, '');
          if (upperLetters.length / letters.length < 0.75) return seg;

          const tokens = seg.split(/(\s+)/);
          let wordIndex = 0;
          return tokens.map(tok => {
            if (/^\s+$/.test(tok) || !tok) return tok;
            const converted = smartConvertWord(tok, wordIndex === 0);
            wordIndex++;
            return converted;
          }).join('');
        }).join('$$');
      }).join('\n');
    }

    function cleanExtraSpaces(text) {
      if (!text) return '';
      return text
        .split('\n')
        .map(ph => ph.split('$$').map(s => s.replace(/[ \t]{2,}/g, ' ').trim()).join('$$'))
        .join('\n')
        .trim();
    }

    function syncAfterBulkChange(msg) {
      refreshAllWarnings();
      renderStats();
      renderTable();
      updateRawPreview();
      populateLedZnrSelect();
      if (state.led.open) renderLedSimulator(false);
      showToast(msg);
    }

    function runBulkSearchReplace() {
      const findStr = $('inpBulkFind')?.value ?? '';
      if (!findStr) {
        showToast('Bitte einen Suchbegriff eingeben.');
        return;
      }
      const replaceStr = $('inpBulkReplace')?.value ?? '';
      const target = $('selBulkTarget')?.value || 'both';
      const caseSens = $('chkBulkCase')?.checked;
      const useRegex = $('chkBulkRegex')?.checked;

      let re;
      try {
        const src = useRegex ? findStr : findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        re = new RegExp(src, caseSens ? 'g' : 'gi');
      } catch (err) {
        showError(`Ungültiger regulärer Ausdruck: ${err.message}`);
        return;
      }

      const fields = target === 'all'
        ? ['line', 'kurztext', 'side', 'front']
        : target === 'both'
          ? ['side', 'front']
          : [target];

      let changedRows = 0;
      for (const r of state.rows) {
        let rowModified = false;
        for (const f of fields) {
          const oldVal = String(r[f] ?? '');
          const newVal = oldVal.replace(re, replaceStr);
          if (newVal !== oldVal) {
            r[f] = newVal;
            rowModified = true;
          }
        }
        if (rowModified) {
          r._edited = true;
          changedRows++;
        }
      }
      syncAfterBulkChange(`Suchen & Ersetzen abgeschlossen: ${changedRows} Zeilen aktualisiert`);
    }

    // ============================================================
    // 7. UI-Rendering (Metadaten, Statistik, Linien, Symbole, Tabelle)
    // ============================================================
    function renderMeta() {
      const { format, meta, signs, fonts } = state.parsed;
      const badgeClass = 'font-mono text-xs px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300';

      const formatLabelMap = {
        'NTD': { text: 'GORBA .ntd', cls: 'bg-blue-500/15 border-blue-500/30 text-blue-300' },
        'MO1': { text: 'LAWO .mo1', cls: 'bg-fuchsia-500/15 border-fuchsia-500/30 text-fuchsia-300' },
        'LAWO-FONT': { text: 'LAWO Font', cls: 'bg-amber-500/15 border-amber-500/30 text-amber-300' },
        'FON': { text: 'GORBA .fon', cls: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300' },
        'CSV': { text: 'iCenter .csv', cls: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' }
      };
      const fmtInfo = formatLabelMap[format] || formatLabelMap.NTD;
      const fmtBadge = `<span class="font-mono text-xs px-2.5 py-1 rounded-full border ${fmtInfo.cls}">${escHtml(fmtInfo.text)}</span>`;

      const hdrFmt = $('headerFormatBadge');
      if (hdrFmt) {
        hdrFmt.textContent = `${fmtInfo.text} aktiv`;
      }

      const items = [
        fmtBadge,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300">${escHtml(state.fileName)}</span>`
      ];
      if (meta.vehicle) items.push(`<span class="${badgeClass}">Fahrzeug: ${escHtml(meta.vehicle)}</span>`);
      if (meta.db) items.push(`<span class="${badgeClass}">Info: ${escHtml(meta.db)}</span>`);
      if (meta.prog) items.push(`<span class="${badgeClass}">${escHtml(meta.prog)}</span>`);
      if (meta.date) items.push(`<span class="${badgeClass}">Datum: ${escHtml(meta.date)}</span>`);
      items.push(`<span class="${badgeClass}">Anzeigen: ${signs.length}</span>`);
      items.push(`<span class="${badgeClass}">Fonts: ${Object.keys(fonts).length}</span>`);
      $('metaItems').innerHTML = items.join('');

      const sizesEl = $('signSizesBar');
      if (sizesEl) {
        const sizeBadges = signs.map(s => {
          const dimText = (s.height && s.width)
            ? `${s.height}×${s.width} px`
            : (s.width ? `B ${s.width} px` : 'Größe unbekannt');
          const isSmall = s.width > 0 && s.width <= 48;
          const colorCls = isSmall
            ? 'bg-slate-800/90 border-slate-700 text-slate-400'
            : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200';
          const lineHint = s.lineRecords && s.lineRecords.size > 0 ? `, ${s.lineRecords.size} Linien` : '';
          return `<span class="font-mono text-xs px-2.5 py-1 rounded-lg border ${colorCls}">` +
            `<strong class="font-semibold">Adr. ${s.addr} (${escHtml(s.name)}):</strong> ${dimText} ` +
            `<span class="opacity-75">(${s.records.size} Ziele${lineHint})</span>` +
          `</span>`;
        });
        sizesEl.innerHTML = `<span class="text-[11px] uppercase tracking-wider text-slate-500 mr-1">Anzeigengrößen (H×B):</span>` + sizeBadges.join('');
      }
    }

    function renderStats() {
      const total = state.rows.length;
      const withLine = state.rows.filter(r => r.line).length;
      const twoLine = state.rows.filter(r => r.front.includes('$$') || r.side.includes('$$')).length;
      const diffs = state.rows.filter(r => r.front !== r.side).length;
      const symCount = state.symbols.length;
      const warnCount = state.rows.filter(r => r.warnings && r.warnings.length > 0).length;

      $('statsItems').innerHTML = [
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300">${total} Ziele</span>`,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">${withLine} mit Linie</span>`,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300">${twoLine} zweizeilig</span>`,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">${diffs} Front ≠ Seite</span>`,
        symCount ? `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-300">${symCount} Symbole</span>` : '',
        warnCount ? `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300">⚠ ${warnCount} prüfen</span>` : ''
      ].filter(Boolean).join('');
    }

    function renderLineTelegrams() {
      const sec = $('lineTelegramsSection');
      if (!sec) return;
      const list = state.lineTelegrams;
      const hasLines = list.length > 0;
      sec.classList.toggle('hidden', !hasLines);
      if (!hasLines) return;

      const badge = $('lineTelegramsCountBadge');
      if (badge) badge.textContent = `${list.length} Linien`;

      const body = $('lineTelegramsBody');
      if (body) body.classList.toggle('hidden', !state.lineTelegramsOpen);
      const toggleBtn = $('btnToggleLineTelegrams');
      if (toggleBtn) toggleBtn.textContent = state.lineTelegramsOpen ? 'Ausblenden' : 'Einblenden';

      const tbody = $('lineTelegramsTbody');
      if (tbody) {
        tbody.innerHTML = list.map(item => {
          const tags = [];
          if (item.hasBmp) tags.push('<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">Grafik</span>');
          if (item.isPeriodic) tags.push('<span class="font-mono text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">Wechsel</span>');
          if (!tags.length) tags.push('<span class="font-mono text-[11px] text-slate-500">Standard</span>');

          return `
            <tr class="hover:bg-slate-800/40">
              <td class="py-2 px-3 font-mono font-semibold text-emerald-300">${item.code}</td>
              <td class="py-2 px-3 font-mono text-slate-200">
                <span class="font-semibold text-white">${escHtml(item.primaryText)}</span>
                <span class="text-slate-400 ml-2">(${escHtml(item.details)})</span>
              </td>
              <td class="py-2 px-3">${tags.join(' ')}</td>
            </tr>
          `;
        }).join('');
      }
    }

    function renderSymbols() {
      const count = state.symbols.length;
      const hasSymbols = count > 0;

      if ($('btnDlBmpZip')) $('btnDlBmpZip').disabled = !hasSymbols;
      if ($('btnDlBmpZipLabel')) $('btnDlBmpZipLabel').textContent = hasSymbols ? `Symbole (${count})` : 'Symbole (.zip)';
      $('symbolsSection')?.classList.toggle('hidden', !hasSymbols);

      if (!hasSymbols) {
        if ($('symbolsGrid')) $('symbolsGrid').innerHTML = '';
        return;
      }

      const totalUsages = state.symbols.reduce((s, x) => s + getSymbolUniqueZnrs(x).length, 0);
      if ($('symbolsCountBadge')) {
        $('symbolsCountBadge').textContent = `${count} eindeutige Symbole • ${totalUsages} Ziel-Zuordnungen`;
      }

      const theme = $('selBmpTheme')?.value || 'led_white';
      const grid = $('symbolsGrid');
      if (!grid) return;
      grid.innerHTML = '';
      grid.classList.toggle('hidden', !state.symbolsOpen);

      for (const sym of state.symbols) {
        const znrMap = new Map();
        for (const u of sym.usages) {
          if (!znrMap.has(u.znr)) {
            znrMap.set(u.znr, { znr: u.znr, displays: new Set(), text: u.text });
          }
          const item = znrMap.get(u.znr);
          item.displays.add(u.display);
          if (!item.text && u.text) item.text = u.text;
        }
        const znrList = [...znrMap.values()];

        const card = document.createElement('div');
        card.className = 'bg-slate-950/80 border border-slate-800 hover:border-amber-500/40 rounded-xl p-3 flex flex-col justify-between gap-3 transition';

        const top = document.createElement('div');
        top.className = 'flex items-center justify-between gap-2 text-xs';
        const metaRight = sym.fontName
          ? `${sym.width}×${sym.height} px • ${escHtml(sym.fontName)} 0x${(sym.charCode ?? 0).toString(16).toUpperCase().padStart(2, '0')}`
          : `${sym.width}×${sym.height} px • 0x${sym.addr.toString(16).toUpperCase().padStart(4, '0')}`;
        const titleLeft = sym.label
          ? `Sym #${String(sym.id).padStart(2, '0')} · ${escHtml(sym.label)}`
          : `Sym #${String(sym.id).padStart(2, '0')}`;
        top.innerHTML = `
          <span class="font-mono font-semibold text-amber-300 truncate" title="${titleLeft}">${titleLeft}</span>
          <span class="font-mono text-[11px] text-slate-400 shrink-0">${metaRight}</span>
        `;

        const previewWrap = document.createElement('div');
        previewWrap.className = 'bg-slate-900 border border-slate-800 rounded-lg p-2.5 flex items-center justify-center min-h-[76px] overflow-hidden';
        const scale = sym.width > 28 ? 3 : 4;
        const canvas = renderBmpToCanvas(sym, theme, scale);
        canvas.className = 'pixelated max-w-full h-auto rounded border border-slate-700/70';
        previewWrap.appendChild(canvas);

        const znrWrap = document.createElement('div');
        znrWrap.className = 'flex flex-col gap-1';
        const znrLabel = document.createElement('span');
        znrLabel.className = 'text-[11px] uppercase tracking-wider text-slate-500';
        znrLabel.textContent = znrList.length === 0
          ? 'Verwendung:'
          : (znrList.length === 1 ? 'Zielnummer:' : `Zielnummern (${znrList.length}):`);
        znrWrap.appendChild(znrLabel);

        const badgesRow = document.createElement('div');
        badgesRow.className = 'flex flex-wrap gap-1';
        if (znrList.length === 0) {
          const chDisp = sym.charCode !== null && sym.charCode >= 0x20 && sym.charCode <= 0x7E
            ? `Zeichen '${String.fromCharCode(sym.charCode)}'`
            : 'Font-Symbol';
          badgesRow.innerHTML = `<span class="font-mono text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700">${escHtml(chDisp)} (nicht im Zieltext)</span>`;
        } else {
          for (const item of znrList) {
            const dispText = [...item.displays].join('/');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.jumpZnr = String(item.znr);
            btn.title = `${dispText}${item.text ? ' — ' + item.text : ''} (Klick zum Filtern in Tabelle)`;
            btn.className = 'font-mono text-[11px] px-2 py-0.5 rounded-md bg-blue-500/15 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 cursor-pointer transition';
            btn.textContent = `ZNR ${item.znr}`;
            badgesRow.appendChild(btn);
          }
        }
        znrWrap.appendChild(badgesRow);

        const renameWrap = document.createElement('div');
        renameWrap.className = 'flex flex-col gap-1';
        renameWrap.innerHTML = `
          <label class="text-[11px] uppercase tracking-wider text-slate-500">Dateiname (Download &amp; CSV 2):</label>
          <div class="flex items-center bg-slate-900 border border-slate-700 focus-within:border-amber-500 rounded-lg overflow-hidden">
            <span class="font-mono text-[11px] text-slate-500 pl-2 pr-1 select-none">Symbols/</span>
            <input type="text" data-rename-sym="${sym.id}" value="${escHtml(sym.fileName)}"
              placeholder="Sym${String(sym.id).padStart(2, '0')}.bmp"
              class="w-full bg-transparent font-mono text-xs text-amber-200 py-1.5 pr-2 outline-none" />
          </div>
        `;

        const actions = document.createElement('div');
        actions.className = 'flex items-center gap-1.5 pt-2 border-t border-slate-800/80';
        actions.innerHTML = `
          <button type="button" data-dl-bmp="${sym.id}"
            class="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600/20 hover:bg-amber-600/35 text-amber-200 border border-amber-500/40 cursor-pointer transition">
            .bmp (1-Bit)
          </button>
          <button type="button" data-dl-png="${sym.id}"
            class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer transition">
            .png (1:1)
          </button>
        `;

        card.append(top, previewWrap, znrWrap, renameWrap, actions);
        grid.appendChild(card);
      }
    }

    function getFilteredRows() {
      const q = state.search.trim().toLowerCase();
      return state.rows.filter(r => {
        if (state.filter === 'withLine' && !r.line) return false;
        if (state.filter === 'twoLine' && !r.front.includes('$$') && !r.side.includes('$$')) return false;
        if (state.filter === 'diff' && r.front === r.side) return false;
        if (state.filter === 'periodic' && !r.isPeriodic) return false;
        if (state.filter === 'hasBmp' && !r.frontBmp && !r.sideBmp) return false;
        if (state.filter === 'warnings' && (!r.warnings || r.warnings.length === 0)) return false;
        if (q) {
          const hay = `${r.znr} ${r.line} ${r.kurztext || ''} ${r.side} ${r.front}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function renderTable() {
      const showKurz = $('chkShowKurztextCol') ? $('chkShowKurztextCol').checked : false;
      $('thKurztext')?.classList.toggle('hidden', !showKurz);

      const list = getFilteredRows();
      const tbody = $('tbody');
      if (!tbody) return;
      const colSpan = showKurz ? 7 : 6;

      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${colSpan}" class="py-10 px-4 text-center text-slate-500">Keine Einträge für diesen Filter gefunden.</td></tr>`;
        return;
      }

      const theme = $('selBmpTheme')?.value || 'led_white';
      const symByAddr = new Map(state.symbols.map(s => [s.addr, s]));

      tbody.innerHTML = list.map(r => {
        const isLedActive = state.led.open && state.led.znr === r.znr;
        const hasWarns = r.warnings && r.warnings.length > 0;

        const badges = [
          `<button type="button" data-led-znr="${r.znr}" title="Ziel ZNR ${r.znr} im LED-Matrix-Live-Simulator öffnen" class="font-mono text-[11px] px-2 py-0.5 rounded-md ${isLedActive ? 'bg-cyan-500/30 text-cyan-200 border-cyan-400' : 'bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/30'} border cursor-pointer transition">LED</button>`
        ];

        if (hasWarns) {
          badges.push(
            `<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/40 cursor-help" title="${escHtml(r.warnings.join(' • '))}">⚠ ${r.warnings.length}</span>`
          );
        }
        if (r.front.includes('$$') || r.side.includes('$$')) {
          badges.push('<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">2-zeilig</span>');
        }
        const maxPhases = Math.max(r.frontPhases || 0, r.sidePhases || 0);
        if (maxPhases > 1 || r.front.includes('\n') || r.side.includes('\n')) {
          const dispPhases = Math.max(
            maxPhases,
            (r.front.match(/\n/g) || []).length + 1,
            (r.side.match(/\n/g) || []).length + 1
          );
          badges.push(`<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30" title="Wechselziel / Alternate mit ${dispPhases} Phasen">${dispPhases}×</span>`);
        }
        if (r.front !== r.side) {
          badges.push('<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">Diff</span>');
        }

        const rowAddrs = [...new Set([...r.frontBmps, ...r.sideBmps].map(b => b.addr))];
        if (rowAddrs.length > 0) {
          for (const addr of rowAddrs) {
            const sym = symByAddr.get(addr);
            if (!sym) continue;
            const thumbUrl = renderBmpToCanvas(sym, theme, 2).toDataURL('image/png');
            const effName = getEffectiveBmpName(sym);
            badges.push(
              `<button type="button" data-row-bmp-id="${sym.id}" title="${escHtml(effName)} (${sym.width}×${sym.height}px) als 1-Bit BMP herunterladen" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/30 cursor-pointer transition">` +
                `<img src="${thumbUrl}" alt="${escHtml(effName)}" class="pixelated h-4 w-auto rounded-sm" />` +
                `<span class="font-mono text-[10px] text-amber-300">${escHtml(effName.replace(/\.bmp$/i, ''))}</span>` +
              `</button>`
            );
          }
        } else if (r.frontBmp || r.sideBmp) {
          badges.push('<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">BMP</span>');
        }

        const sideRows = Math.max(1, (r.side.match(/\n/g) || []).length + 1);
        const frontRows = Math.max(1, (r.front.match(/\n/g) || []).length + 1);

        const kurzCell = showKurz ? `
          <td class="py-1.5 px-3 align-top">
            <input data-field="kurztext" value="${escHtml(r.kurztext || '')}" placeholder="(leer)"
              class="cell-edit w-full font-mono text-xs sm:text-sm text-cyan-200 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-cyan-500 rounded-lg px-2 py-1 outline-none" />
          </td>
        ` : '';

        const rowClasses = [
          'hover:bg-slate-800/40 transition-colors',
          hasWarns ? 'row-has-warning' : '',
          isLedActive ? 'row-led-active' : ''
        ].filter(Boolean).join(' ');

        return `
          <tr data-znr="${r.znr}" class="${rowClasses}">
            <td class="py-1.5 px-3 font-mono text-xs text-slate-500 align-top pt-2.5">rec</td>
            <td class="py-1.5 px-3 font-mono text-xs sm:text-sm font-semibold text-blue-300 align-top pt-2">${r.znr}</td>
            <td class="py-1.5 px-3 align-top">
              <input data-field="line" value="${escHtml(r.line)}" placeholder="—"
                class="cell-edit w-20 font-mono text-xs sm:text-sm font-semibold text-emerald-300 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-emerald-500 rounded-lg px-2 py-1 outline-none" />
            </td>
            ${kurzCell}
            <td class="py-1.5 px-3 align-top">
              <textarea data-field="side" rows="${sideRows}" placeholder="(leer)"
                class="cell-edit w-full font-mono text-xs sm:text-sm text-slate-100 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-blue-500 rounded-lg px-2 py-1 outline-none">${escHtml(r.side)}</textarea>
            </td>
            <td class="py-1.5 px-3 align-top">
              <textarea data-field="front" rows="${frontRows}" placeholder="(leer)"
                class="cell-edit w-full font-mono text-xs sm:text-sm text-slate-100 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-blue-500 rounded-lg px-2 py-1 outline-none">${escHtml(r.front)}</textarea>
            </td>
            <td class="py-1.5 px-3 whitespace-nowrap align-top pt-2">
              <div class="flex flex-wrap items-center gap-1">${badges.join('')}</div>
            </td>
          </tr>
        `;
      }).join('');
    }

    // ============================================================
    // 8. CSV-Generierung & Encoding (UTF-8 / Windows-1252)
    // ============================================================
    function csvEscape(val, delim) {
      const s = String(val ?? '');
      if (s.includes(delim) || s.includes('"') || s.includes('\n') || s.includes('\r')) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    }

    function buildCsv1() {
      const d = $('selCsv1Delim')?.value || ';';
      const basisVer = ($('inpBasisVersion')?.value ?? '').trim();
      const header = ['atr', ' BASIS_VERSION', ' ZNR_NR', ' FAHRERKURZTEXT', ' SEITENTEXT', ' ZNR_TEXT', ' ZNR_CODE'].join(d);
      const lines = [header];

      for (const r of state.rows) {
        lines.push([
          'rec',
          csvEscape(basisVer, d),
          r.znr,
          csvEscape(r.kurztext || '', d),
          csvEscape(r.side, d),
          csvEscape(r.front, d),
          ''
        ].join(d));
      }
      return lines.join('\r\n') + '\r\n';
    }

    function buildCsv2() {
      const onlyWithData = $('chkCsv2OnlyWithLine') ? $('chkCsv2OnlyWithLine').checked : true;
      const withHeader = $('chkCsv2Header') ? $('chkCsv2Header').checked : true;
      const includeSymbols = $('chkCsv2IncludeSymbols') ? $('chkCsv2IncludeSymbols').checked : true;
      const symByAddr = new Map(state.symbols.map(s => [s.addr, s]));

      const lines = [];
      if (withHeader) {
        lines.push(includeSymbols ? '#Destinfo;#linie;#Symbole' : '#Destinfo;#linie');
      }

      for (const r of state.rows) {
        let symCol = '';
        if (includeSymbols) {
          const addrs = [...new Set([...r.frontBmps, ...r.sideBmps].map(b => b.addr))];
          const paths = addrs
            .map(a => symByAddr.get(a))
            .filter(Boolean)
            .map(sym => `Symbols/${getEffectiveBmpName(sym)}`);
          symCol = paths.join(',');
        }

        if (onlyWithData && !r.line && !symCol) continue;

        if (includeSymbols) {
          lines.push(`${r.znr};${csvEscape(r.line, ';')};${symCol}`);
        } else {
          lines.push(`${r.znr};${csvEscape(r.line, ';')}`);
        }
      }
      return lines.join('\r\n') + (lines.length ? '\r\n' : '');
    }

    function buildLineTelegramsCsv() {
      const lines = ['#LinienCode;#LinienText;#Anzeigen;#Grafik'];
      for (const item of state.lineTelegrams) {
        lines.push([
          item.code,
          csvEscape(item.primaryText, ';'),
          csvEscape(item.details, ';'),
          item.hasBmp ? 'BMP' : ''
        ].join(';'));
      }
      return lines.join('\r\n') + '\r\n';
    }

    function buildSymbolMapCsv(mode) {
      const lines = ['ZNR_NR;ANZEIGE;ADRESSE;SYMBOL_ID;DATEINAME_BMP;CSV2_PFAD;BREITE;HOEHE;POS_X;POS_Y;QUELLE;ZIELTEXT'];
      const allRows = [];

      for (const sym of state.symbols) {
        const sourceInfo = sym.fontName
          ? `${sym.fontName} [0x${(sym.charCode ?? 0).toString(16).toUpperCase().padStart(2, '0')}${sym.label ? ' ' + sym.label : ''}]`
          : '0x' + sym.addr.toString(16).toUpperCase().padStart(4, '0');

        if (sym.usages.length === 0) {
          allRows.push({
            znr: 999999,
            signAddr: 0,
            line: [
              '',
              'Font-Symbol',
              '',
              `Sym${String(sym.id).padStart(2, '0')}`,
              makeSymbolFileName(sym, 'bmp', null),
              `Symbols/${getEffectiveBmpName(sym)}`,
              sym.width,
              sym.height,
              '',
              '',
              csvEscape(sourceInfo, ';'),
              csvEscape(sym.label || '', ';')
            ].join(';')
          });
          continue;
        }

        for (const u of sym.usages) {
          const fname = mode === 'per_znr'
            ? makeSymbolFileName(sym, 'bmp', u.znr)
            : makeSymbolFileName(sym, 'bmp', null);
          allRows.push({
            znr: u.znr,
            signAddr: u.signAddr,
            line: [
              u.znr,
              u.display,
              u.signAddr,
              `Sym${String(sym.id).padStart(2, '0')}`,
              fname,
              `Symbols/${getEffectiveBmpName(sym)}`,
              sym.width,
              sym.height,
              u.x,
              u.y,
              csvEscape(sourceInfo, ';'),
              csvEscape(u.text, ';')
            ].join(';')
          });
        }
      }

      allRows.sort((a, b) => a.znr - b.znr || a.signAddr - b.signAddr);
      allRows.forEach(r => lines.push(r.line));
      return lines.join('\r\n') + '\r\n';
    }

    function updateRawPreview() {
      const includeSymbols = $('chkCsv2IncludeSymbols') ? $('chkCsv2IncludeSymbols').checked : true;
      const hintEl = $('rawCsv2HeaderHint');
      if (hintEl) {
        hintEl.textContent = includeSymbols ? '#Destinfo;#linie;#Symbole' : '#Destinfo;#linie';
      }
      if (!state.showRaw || !state.parsed) return;
      if ($('rawCsv1')) $('rawCsv1').value = buildCsv1();
      if ($('rawCsv2')) $('rawCsv2').value = buildCsv2();
    }

    function encodeTextToBytes(text) {
      const mode = $('selEncoding')?.value || 'utf8bom';
      if (mode === 'win1252') {
        const out = new Uint8Array(text.length);
        for (let i = 0; i < text.length; i++) {
          out[i] = charToWin1252Byte(text[i]);
        }
        return out;
      }
      const prefix = mode === 'utf8bom' ? '\uFEFF' : '';
      return new TextEncoder().encode(prefix + text);
    }

    function encodeForDownload(text) {
      const mode = $('selEncoding')?.value || 'utf8bom';
      const bytes = encodeTextToBytes(text);
      const mime = mode === 'win1252' ? 'text/csv;charset=windows-1252' : 'text/csv;charset=utf-8';
      return new Blob([bytes], { type: mime });
    }

    function downloadCsv(text, suffix) {
      const base = getCleanBaseName();
      const blob = encodeForDownload(text);
      triggerBlobDownload(blob, `${base}_${suffix}.csv`);
      showToast(`Heruntergeladen: ${base}_${suffix}.csv`);
    }

    // ============================================================
    // 9. Datei-Upload & Event-Listener
    // ============================================================
    function populateSignSelects(signs) {
      const options = ['<option value="-1">— Keine / Leer —</option>']
        .concat(signs.map(s => {
          const dim = (s.height && s.width) ? ` · ${s.height}×${s.width} px` : '';
          return `<option value="${s.addr}">Adr. ${s.addr} — ${escHtml(s.name)}${dim} (${s.records.size} Ziele)</option>`;
        }))
        .join('');

      if ($('selFront')) $('selFront').innerHTML = options;
      if ($('selSide')) $('selSide').innerHTML = options;

      const has1 = signs.some(s => s.addr === 1);
      const has2 = signs.some(s => s.addr === 2);
      if ($('selFront')) $('selFront').value = has1 ? '1' : (signs[0] ? String(signs[0].addr) : '-1');
      if ($('selSide')) $('selSide').value = has2 ? '2' : (signs[1] ? String(signs[1].addr) : '-1');
    }

    async function handleFile(file) {
      if (!file) return;
      hideError();
      try {
        const buf = await file.arrayBuffer();
        state.fileName = file.name;
        state.symbolNames = {};
        state.parsed = parseFileBuffer(buf, file.name);

        if (state.parsed.format === 'CSV') {
          if (state.parsed.importedBasisVersion && $('inpBasisVersion')) {
            $('inpBasisVersion').value = state.parsed.importedBasisVersion;
          }
          const hasAnyKurz = [...(state.parsed.csvRowsMeta?.values() || [])].some(r => r.kurztext);
          if (hasAnyKurz && $('chkShowKurztextCol')) {
            $('chkShowKurztextCol').checked = true;
          }
        }

        populateSignSelects(state.parsed.signs);
        renderMeta();

        $('controlsPanel')?.classList.remove('hidden');
        $('metaBar')?.classList.remove('hidden');
        $('toolbar')?.classList.remove('hidden');

        ['btnDlFullZip', 'btnDlCsv1', 'btnDlCsv2', 'btnCopyCsv1', 'btnCopyCsv2'].forEach(id => {
          if ($(id)) $(id).disabled = false;
        });

        state.led.znr = null;
        state.led.phaseTick = 0;
        state.led.scrollTick = 0;

        rebuildRows();
        showToast(`${file.name} (${state.parsed.format}) geladen — ${state.rows.length} Ziele`);
      } catch (err) {
        console.error(err);
        showError(err.message || 'Unbekannter Fehler beim Lesen der Datei.');
      }
    }

    // Initialisierung beim Start
    renderVersionInfo();
    ensureLedTimer();

    // Changelog-Modal
    $('btnVersionBadge')?.addEventListener('click', openVersionModal);
    $('btnOpenChangelogFooter')?.addEventListener('click', openVersionModal);
    $('btnCloseVersionModal')?.addEventListener('click', closeVersionModal);
    $('versionModal')?.addEventListener('click', e => {
      if (e.target === $('versionModal')) closeVersionModal();
    });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeVersionModal();
    });

    // Datei-Input & Drag-and-Drop
    const dz = $('dropzone');
    const fi = $('fileInput');

    fi?.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (file) handleFile(file);
      e.target.value = '';
    });

    if (dz) {
      const highlightDrop = e => {
        e.preventDefault();
        e.stopPropagation();
        dz.classList.add('border-blue-500', 'bg-blue-950/30');
      };
      const unhighlightDrop = e => {
        e.preventDefault();
        e.stopPropagation();
        dz.classList.remove('border-blue-500', 'bg-blue-950/30');
      };

      dz.addEventListener('dragenter', highlightDrop);
      dz.addEventListener('dragover', highlightDrop);
      dz.addEventListener('dragleave', unhighlightDrop);
      dz.addEventListener('drop', e => {
        unhighlightDrop(e);
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleFile(file);
      });
    }

    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', e => {
      e.preventDefault();
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    $('btnCloseError')?.addEventListener('click', hideError);

    // Konfigurations-Optionen, die Zeilen neu aufbauen
    [
      'selFront', 'selSide', 'selPeriodicMode', 'selKurztextMode',
      'chkStripLine', 'chkStripLinePrefix', 'chkIbisUmlauts', 'chkTrim',
      'inpLineRegex', 'inpLineMaxX'
    ].forEach(id => {
      $(id)?.addEventListener('change', () => {
        rebuildRows();
        updateRawPreview();
      });
    });
    $('inpLineRegex')?.addEventListener('input', rebuildRows);

    // Reine Ausgabe-/Ansichts-Optionen (ohne Überschreiben manueller Tabellen-Edits)
    ['selCsv1Delim', 'selEncoding', 'chkCsv2IncludeSymbols', 'chkCsv2OnlyWithLine', 'chkCsv2Header'].forEach(id => {
      $(id)?.addEventListener('change', updateRawPreview);
    });
    $('inpBasisVersion')?.addEventListener('input', updateRawPreview);
    $('chkShowKurztextCol')?.addEventListener('change', renderTable);

    // LED-Matrix-Simulator Events
    $('btnToggleLedBar')?.addEventListener('click', () => toggleLedSection());
    $('btnToggleLedSection')?.addEventListener('click', () => toggleLedSection(false));
    $('btnLedPrev')?.addEventListener('click', () => stepLedZnr(-1));
    $('btnLedNext')?.addEventListener('click', () => stepLedZnr(1));
    $('selLedZnr')?.addEventListener('change', e => {
      const val = parseInt(e.target.value, 10);
      if (!Number.isNaN(val)) {
        state.led.znr = val;
        state.led.phaseTick = 0;
        state.led.scrollTick = 0;
        state.led.lastPhaseSwitch = Date.now();
        renderLedSimulator(false);
        renderTable();
      }
    });
    $('selLedPhase')?.addEventListener('change', () => {
      state.led.lastPhaseSwitch = Date.now();
      renderLedSimulator(false);
    });
    $('btnLedPlayPause')?.addEventListener('click', () => {
      state.led.playing = !state.led.playing;
      const btn = $('btnLedPlayPause');
      if (btn) btn.textContent = state.led.playing ? '⏸ Pause' : '▶ Start';
    });
    $('selLedColor')?.addEventListener('change', () => renderLedSimulator(true));
    $('selLedZoom')?.addEventListener('change', () => renderLedSimulator(false));
    $('chkLedDetails')?.addEventListener('change', () => renderLedSimulator(false));

    // Linien-Telegramme Events
    $('btnToggleLineTelegrams')?.addEventListener('click', () => {
      state.lineTelegramsOpen = !state.lineTelegramsOpen;
      renderLineTelegrams();
    });
    $('btnDlLineTelegramsCsv')?.addEventListener('click', () => {
      if (!state.lineTelegrams.length) return;
      downloadCsv(buildLineTelegramsCsv(), 'linientelegramme');
    });

    // Symbole / BMP Events
    $('selBmpTheme')?.addEventListener('change', () => {
      renderSymbols();
      renderTable();
    });
    $('btnDlBmpZip')?.addEventListener('click', downloadAllSymbolsZip);
    $('btnDlBmpZip2')?.addEventListener('click', downloadAllSymbolsZip);
    $('btnDlBmpMapCsv')?.addEventListener('click', () => {
      if (!state.symbols.length) return;
      const mode = $('selBmpZipMode')?.value || 'custom';
      downloadCsv(buildSymbolMapCsv(mode), 'symbole_mapping');
    });
    $('btnToggleSymbols')?.addEventListener('click', () => {
      state.symbolsOpen = !state.symbolsOpen;
      $('symbolsGrid')?.classList.toggle('hidden', !state.symbolsOpen);
      if ($('btnToggleSymbols')) {
        $('btnToggleSymbols').textContent = state.symbolsOpen ? 'Ausblenden' : 'Einblenden';
      }
    });

    $('symbolsGrid')?.addEventListener('click', e => {
      const jumpBtn = e.target.closest('[data-jump-znr]');
      if (jumpBtn) {
        const znr = jumpBtn.dataset.jumpZnr;
        state.filter = 'all';
        state.search = znr;
        if ($('inpSearch')) $('inpSearch').value = znr;
        document.querySelectorAll('.pill').forEach(p => {
          const isAll = p.dataset.filter === 'all';
          p.className = isAll
            ? 'pill active px-3 py-1.5 rounded-full text-xs font-medium bg-blue-600/20 text-blue-300 border border-blue-500/40 cursor-pointer'
            : 'pill px-3 py-1.5 rounded-full text-xs font-medium bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700 cursor-pointer';
        });
        renderTable();
        $('tbody')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        showToast(`Tabelle gefiltert auf ZNR ${znr}`);
        return;
      }

      const bmpBtn = e.target.closest('[data-dl-bmp]');
      if (bmpBtn) {
        const sym = state.symbols.find(s => s.id === parseInt(bmpBtn.dataset.dlBmp, 10));
        if (sym) downloadSingleBmp(sym);
        return;
      }

      const pngBtn = e.target.closest('[data-dl-png]');
      if (pngBtn) {
        const sym = state.symbols.find(s => s.id === parseInt(pngBtn.dataset.dlPng, 10));
        if (sym) downloadSinglePng(sym);
      }
    });

    $('symbolsGrid')?.addEventListener('input', e => {
      const inp = e.target.closest('[data-rename-sym]');
      if (!inp) return;
      const sym = state.symbols.find(s => s.id === parseInt(inp.dataset.renameSym, 10));
      if (!sym) return;
      sym.fileName = inp.value;
      state.symbolNames[sym.addr] = inp.value;
      updateRawPreview();
    });

    $('symbolsGrid')?.addEventListener('change', e => {
      const inp = e.target.closest('[data-rename-sym]');
      if (!inp) return;
      const sym = state.symbols.find(s => s.id === parseInt(inp.dataset.renameSym, 10));
      if (!sym) return;
      const normalized = normalizeBmpFileName(inp.value, sym.id);
      sym.fileName = normalized;
      state.symbolNames[sym.addr] = normalized;
      inp.value = normalized;
      renderTable();
      updateRawPreview();
    });

    // Tabellen-Interaktionen (LED-Vorschau, BMP-Klick, Live-Edits)
    $('tbody')?.addEventListener('click', e => {
      const ledBtn = e.target.closest('[data-led-znr]');
      if (ledBtn) {
        const znr = parseInt(ledBtn.dataset.ledZnr, 10);
        if (!Number.isNaN(znr)) openLedForZnr(znr, true);
        return;
      }

      const bmpBtn = e.target.closest('[data-row-bmp-id]');
      if (bmpBtn) {
        const sym = state.symbols.find(s => s.id === parseInt(bmpBtn.dataset.rowBmpId, 10));
        if (sym) downloadSingleBmp(sym);
      }
    });

    $('tbody')?.addEventListener('input', e => {
      const inp = e.target.closest('.cell-edit');
      if (!inp) return;
      if (inp.tagName === 'TEXTAREA') {
        inp.rows = Math.max(1, (inp.value.match(/\n/g) || []).length + 1);
      }
      const tr = inp.closest('tr');
      const znr = parseInt(tr.dataset.znr, 10);
      const row = state.rows.find(r => r.znr === znr);
      if (row) {
        row[inp.dataset.field] = inp.value;
        row._edited = true;
        refreshAllWarnings();
        renderStats();
        updateRawPreview();
        if (state.led.open && state.led.znr === znr) {
          renderLedSimulator(false);
        }
      }
    });

    // Filter, Suche & Panels
    $('filterPills')?.addEventListener('click', e => {
      const btn = e.target.closest('.pill');
      if (!btn) return;
      document.querySelectorAll('.pill').forEach(p => {
        const isWarn = p.dataset.filter === 'warnings';
        p.className = isWarn
          ? 'pill px-3 py-1.5 rounded-full text-xs font-medium bg-slate-900 text-rose-300 border border-slate-800 hover:border-rose-500/40 cursor-pointer'
          : 'pill px-3 py-1.5 rounded-full text-xs font-medium bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700 cursor-pointer';
      });
      btn.className = 'pill active px-3 py-1.5 rounded-full text-xs font-medium bg-blue-600/20 text-blue-300 border border-blue-500/40 cursor-pointer';
      state.filter = btn.dataset.filter;
      renderTable();
    });

    $('inpSearch')?.addEventListener('input', e => {
      state.search = e.target.value;
      renderTable();
    });

    $('btnToggleBulk')?.addEventListener('click', () => {
      state.showBulk = !state.showBulk;
      $('bulkToolsPanel')?.classList.toggle('hidden', !state.showBulk);
    });

    $('btnToggleRaw')?.addEventListener('click', () => {
      state.showRaw = !state.showRaw;
      $('rawPreviewPanel')?.classList.toggle('hidden', !state.showRaw);
      updateRawPreview();
    });

    // Stapel-Bearbeitung Aktionen
    $('btnBulkReplace')?.addEventListener('click', runBulkSearchReplace);

    $('btnBulkFillSide')?.addEventListener('click', () => {
      let count = 0;
      for (const r of state.rows) {
        if (!r.side.trim() && r.front.trim()) {
          r.side = r.front;
          r._edited = true;
          count++;
        }
      }
      syncAfterBulkChange(`Leere Seitentexte aus Fronttext gefüllt: ${count} Zeilen`);
    });

    $('btnBulkFillFront')?.addEventListener('click', () => {
      let count = 0;
      for (const r of state.rows) {
        if (!r.front.trim() && r.side.trim()) {
          r.front = r.side;
          r._edited = true;
          count++;
        }
      }
      syncAfterBulkChange(`Leere Fronttexte aus Seitentext gefüllt: ${count} Zeilen`);
    });

    $('btnBulkSwap')?.addEventListener('click', () => {
      for (const r of state.rows) {
        const tmp = r.front;
        r.front = r.side;
        r.side = tmp;
        r._edited = true;
      }
      syncAfterBulkChange(`Front- und Seitentext (E ↔ F) in ${state.rows.length} Zeilen getauscht`);
    });

    $('btnBulkSmartCase')?.addEventListener('click', () => {
      let count = 0;
      for (const r of state.rows) {
        const newFront = smartTitleCaseText(r.front);
        const newSide = smartTitleCaseText(r.side);
        const newKurz = smartTitleCaseText(r.kurztext);
        if (newFront !== r.front || newSide !== r.side || newKurz !== r.kurztext) {
          r.front = newFront;
          r.side = newSide;
          r.kurztext = newKurz;
          r._edited = true;
          count++;
        }
      }
      syncAfterBulkChange(`Smart GROSS → Normal angewendet: ${count} Zeilen umgewandelt`);
    });

    $('btnBulkCleanSpaces')?.addEventListener('click', () => {
      let count = 0;
      for (const r of state.rows) {
        const nf = cleanExtraSpaces(r.front);
        const ns = cleanExtraSpaces(r.side);
        const nk = cleanExtraSpaces(r.kurztext);
        if (nf !== r.front || ns !== r.side || nk !== r.kurztext) {
          r.front = nf;
          r.side = ns;
          r.kurztext = nk;
          r._edited = true;
          count++;
        }
      }
      syncAfterBulkChange(`Leerzeichen bereinigt in ${count} Zeilen`);
    });

    $('btnBulkReset')?.addEventListener('click', () => {
      rebuildRows();
      showToast('Alle Zeilen frisch aus der Originaldatei geladen');
    });

    // Haupt-Export-Buttons
    $('btnDlFullZip')?.addEventListener('click', downloadFullPackageZip);
    $('btnDlCsv1')?.addEventListener('click', () => downloadCsv(buildCsv1(), 'icenter'));
    $('btnDlCsv2')?.addEventListener('click', () => downloadCsv(buildCsv2(), 'linien'));
    $('btnCopyCsv1')?.addEventListener('click', () => copyToClipboard(buildCsv1(), 'CSV 1 (iCenter Mapping) in Zwischenablage kopiert'));
    $('btnCopyCsv2')?.addEventListener('click', () => copyToClipboard(buildCsv2(), 'CSV 2 (#Destinfo;#linie;#Symbole) in Zwischenablage kopiert'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
