/**
 * GORBA .ntd & LAWO .mo1 -> iCenter CSV & Bitmap Konverter
 * Eigenständige Anwendungslogik (app.js)
 * Version: v1.6.0 (10.12.2026)
 *
 * Funktionen:
 *  - Automatische Formaterkennung für GORBA Alpha-NT (.ntd) & LAWO (.mo1)
 *  - Sichtbare Versionierung & interaktive Versionshistorie (Changelog)
 *  - Binär-Parser für .ntd (inkl. Periodic-/Wechselzielen & I-Sektion Größen)
 *  - Binär-Parser für .mo1 (FORM0 Ziele, FORM2 Linien, FORM6 Anzeigen, FORM8 Font-Symbole)
 *  - Echter Alternate-Export via Zeilenumbruch (\n in "..." = Excel Alt+Enter)
 *  - Automatische Erkennung und Trennung von Liniennummern
 *  - Y-Sortierung für mehrzeilige Zieltexte (Trennzeichen "$$")
 *  - Optionale IBIS / DIN 66003 Umlaut-Korrektur ({ | } ~ [ \ ])
 *  - Export von CSV 1 (iCenter Mapping, Standard-Trennzeichen ";")
 *  - Export von CSV 2 (#Destinfo;#linie;#Symbole mit "Symbols/dateiname.bmp")
 *  - Dekodierung eingebetteter 1-Bit-Symbole inkl. Umbenennung, BMP/PNG & ZIP-Export
 */

(() => {
  'use strict';

  // ============================================================
  // Zentrale Versionsverwaltung (Single Source of Truth)
  // ============================================================
  const APP_VERSION = 'v1.6.0';
  const APP_BUILD_DATE = '10.12.2026';

  const APP_CHANGELOG = [
    {
      version: 'v1.6.0',
      date: '10.12.2026',
      title: 'LAWO .mo1 Font-Symbole (FORM8) & Excel Alternate (Alt+Enter)',
      changes: [
        'Vollständiger FORM8-Decoder liest 1-Bit-Symbole direkt aus LAWO .mo1 Symbol-Fonts (z. B. BASLASYM.F24) inkl. eingebetteter Symbolnamen',
        'Alternate-Modus (Zeilenumbruch \\n in "..." wie Excel Alt+Enter) als neuer Standard für Wechseltexte in .ntd & .mo1',
        'Mehrzeilige Alternate-Zellen direkt in der Tabelle sichtbar & editierbar (Enter = nächste Wechselphase)',
        'Robuster FORM-Chunk-Scanner verhindert das Überspringen von FORM2/FORM6/FORM8-Blöcken',
        'Korrektur bei .mo1 Seitenwechsel-Bytes (0x48), damit kein Anfangsbuchstabe abgeschnitten wird'
      ]
    },
    {
      version: 'v1.5.0',
      date: '10.12.2026',
      title: 'LAWO .mo1 Auto-Erkennung & CSS-Fix',
      changes: [
        'Vollständiger LAWO .mo1 Parser (FORM0 Ziele, FORM2 Linien, FORM6 Anzeigen & Maße)',
        'Automatische Erkennung von .ntd und .mo1 ohne manuelle Umschaltung',
        'CP850-Dekodierung für deutsche & französische Umlaute (ä, ö, ü, Ö, é) in .mo1 Dateien',
        'Korrekte vertikale Zeilensortierung ($$) & Wechselphasen (H-Seiten) für .mo1',
        'styles.css als saubere, fehlerfreie CSS-Datei korrigiert'
      ]
    },
    {
      version: 'v1.4.0',
      date: '10.12.2026',
      title: 'Sichtbare Versionierung & Changelog',
      changes: [
        'Versions-Badge (v1.4.0) direkt im Header, Browsertab und Footer sichtbar',
        'Klickbare Versionshistorie (Changelog-Fenster) integriert',
        'Cache-Busting (?v=1.4.0) für styles.css und app.js hinzugefügt',
        'Alle Hilfs- und Decoderfunktionen vollständig konsolidiert'
      ]
    },
    {
      version: 'v1.3.0',
      date: '10.12.2026',
      title: 'Periodic-/Wechselziele & Anzeigengrößen',
      changes: [
        'Unterstützung für Periodic-/Wechselziele (0xE0) und Delete-Blöcke (0x40)',
        'Anzeigengrößen (H×B in Pixel) aus der I-Sektion direkt nach dem Einlesen sichtbar',
        'Wechseltext-Modus wählbar (1. Phase, letzte Phase oder alle Phasen verbunden)'
      ]
    },
    {
      version: 'v1.2.0',
      date: '10.12.2026',
      title: 'IBIS-Umlaute, Semikolon & Symbol-Umbenennung',
      changes: [
        'Semikolon (;) als Standard-Trennzeichen für CSV 1 gesetzt',
        'Automatische IBIS-Umlaut-Korrektur ({ | } ~ [ \\ ] → ä ö ü ß Ä Ö Ü)',
        'Symbole direkt im Tool umbenennbar; CSV 2 mit Kopfzeile #Destinfo;#linie;#Symbole'
      ]
    },
    {
      version: 'v1.1.0',
      date: '09.12.2026',
      title: '1-Bit Bitmap- & ZIP-Export',
      changes: [
        'Dekodierung eingebetteter 1-Bit-Symbole inkl. Zielnummern-Verweis',
        'Export als echte 1-Bit .bmp, 1:1 .png oder gesammelt als ZIP-Archiv inkl. Mapping-CSV'
      ]
    },
    {
      version: 'v1.0.0',
      date: '09.12.2026',
      title: 'Erstversion (.ntd → iCenter CSV)',
      changes: [
        'Binär-Parser für GORBA Alpha-NT (.ntd) Dateien',
        'Y-Sortierung für zweizeilige Ziele ($$) & automatische Liniennummern-Erkennung'
      ]
    }
  ];

  function initApp() {
    // ============================================================
    // 0. Konfiguration, Decoder & Anwendungszustand
    // ============================================================
    let dec1252;
    try {
      dec1252 = new TextDecoder('windows-1252');
    } catch (_) {
      dec1252 = new TextDecoder('iso-8859-1');
    }

    const IBIS_UMLAUT_MAP = {
      '{': 'ä',
      '|': 'ö',
      '}': 'ü',
      '~': 'ß',
      '[': 'Ä',
      '\\': 'Ö',
      ']': 'Ü'
    };

    const WIN1252_EXTRA = {
      0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
      0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
      0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
      0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
      0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
      0x017E: 0x9E, 0x0178: 0x9F
    };

    // Vollständige DOS Codepage 850 Tabelle (0x80..0xFF) für LAWO .mo1 Texte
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

    function decodeCp850(bytes) {
      let out = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if (b < 0x80) {
          out += String.fromCharCode(b);
        } else {
          out += CP850_HIGH[b - 0x80] || '';
        }
      }
      return out;
    }

    const state = {
      fileName: '',
      parsed: null,
      rows: [],
      symbols: [],
      symbolNames: {},
      symbolsOpen: true,
      filter: 'all',
      search: '',
      showRaw: false
    };

    const $ = id => document.getElementById(id);

    // ============================================================
    // 1. Versionierung & UI-Hilfsfunktionen
    // ============================================================
    function renderVersionInfo() {
      document.title = `NTD & MO1 → iCenter CSV Konverter — ${APP_VERSION}`;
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

    function openVersionModal() {
      $('versionModal')?.classList.remove('hidden');
    }

    function closeVersionModal() {
      $('versionModal')?.classList.add('hidden');
    }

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
      }, 2800);
    }

    function showError(msg) {
      const box = $('errorBox');
      const txt = $('errorMsg');
      if (txt) txt.textContent = msg;
      if (box) box.classList.remove('hidden');
    }

    function hideError() {
      $('errorBox')?.classList.add('hidden');
    }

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
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function convertIbisUmlauts(text) {
      if (!text) return '';
      return text.replace(/[{|}~\[\\\]]/g, ch => IBIS_UMLAUT_MAP[ch] || ch);
    }

    function normalizeBmpFileName(rawName, symId) {
      let name = String(rawName ?? '').trim();
      name = name.replace(/^symbols[\\/]/i, '');
      name = name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
      if (!name) {
        name = `Sym${String(symId).padStart(2, '0')}.bmp`;
      }
      if (!/\.bmp$/i.test(name)) {
        name += '.bmp';
      }
      return name;
    }

    function getEffectiveBmpName(sym) {
      return normalizeBmpFileName(sym.fileName, sym.id);
    }

    // ============================================================
    // 2. GORBA Alpha-NT (.ntd) Binär-Parser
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
      const meta = {
        vehicle: '',
        prog: '',
        date: '',
        db: '',
        signNames: {}
      };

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

      // Fallback: GORBA-Signaturzeile am Dateiende
      const footerIdx = fullText.lastIndexOf('GORBA AG');
      if (footerIdx !== -1) {
        const parts = fullText.slice(footerIdx).split(';');
        if (!meta.date && parts[2]) meta.date = parts[2].trim();
        if (!meta.prog && parts[5]) meta.prog = `Alpha-NT ${parts[5].trim()}`;
      }

      return meta;
    }

    function parseFontTable(bytes, cOffset) {
      const fonts = {};
      if (!cOffset || cOffset >= bytes.length) return fonts;

      for (let i = 0; i < 16; i++) {
        const entryOff = cOffset + i * 3;
        if (entryOff + 3 > bytes.length) break;
        const fOff = readU24LE(bytes, entryOff);
        if (fOff < 0xC0 || fOff >= cOffset || (bytes[fOff] & 0xF0) !== 0x80) break;
        const height = bytes[fOff + 2];
        const name = dec1252.decode(bytes.subarray(fOff + 3, fOff + 11)).trim();
        fonts[i] = { index: i, name, height };
      }
      return fonts;
    }

    function parseZSection(bytes, startOff, maxOff) {
      const records = new Map();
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

          const bank = (b3 & 0x07) << 16;
          const addr = bank | (ptrHi << 8) | ptrLo;
          const typeBits = b3 & 0xF8;
          const fontIdx = b4 >> 4;
          const flags = b4 & 0x0F;

          if (typeBits === 0x08) {
            blocks.push({
              type: 'text',
              marker: bMarker,
              text: readPascalString(bytes, addr),
              fontIdx,
              flags,
              x,
              y
            });
          } else if (typeBits === 0x20) {
            blocks.push({
              type: 'bmp',
              marker: bMarker,
              addr,
              bmp: decodeBitmap(bytes, addr),
              fontIdx,
              flags,
              x,
              y
            });
          } else if (typeBits === 0x40) {
            blocks.push({
              type: 'delete',
              marker: bMarker,
              x1: ptrLo,
              x2: ptrHi,
              y1: b4,
              y2: x
            });
          }
        }

        if (!records.has(znr)) {
          records.set(znr, { isPeriodic, blocks });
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

      const signs = [];
      for (let addr = 1; addr <= 15; addr++) {
        const base = 8 + (addr - 1) * 12;
        if (base + 12 > bytes.length) break;
        const lOff = bytes[base] === 0x4C ? readU24LE(bytes, base + 1) : 0;
        const zOff = bytes[base + 4] === 0x5A ? readU24LE(bytes, base + 5) : 0;
        const iOff = bytes[base + 8] === 0x49 ? readU24LE(bytes, base + 9) : 0;

        if (zOff > 0 && zOff < bytes.length) {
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
            records: new Map()
          });
        }
      }

      if (signs.length === 0) {
        throw new Error('In dieser .ntd Datei wurden keine Z-Anzeigedaten gefunden.');
      }

      const sortedByOff = [...signs].sort((a, b) => a.zOff - b.zOff);
      for (let i = 0; i < sortedByOff.length; i++) {
        const cur = sortedByOff[i];
        const nextBoundary = (i + 1 < sortedByOff.length)
          ? Math.min(sortedByOff[i + 1].iOff || sortedByOff[i + 1].zOff, sortedByOff[i + 1].zOff)
          : bytes.length;
        cur.records = parseZSection(bytes, cur.zOff, nextBoundary);
      }

      return { format: 'NTD', meta, fonts, signs };
    }

    // ============================================================
    // 2b. LAWO (.mo1) Binär-Parser (FORM0 / FORM2 / FORM6 / FORM8)
    // ============================================================
    function findMo1Chunks(bytes) {
      const raw = [];
      let i = 0;

      // Alle gültigen FORM0/FORM2/FORM6/FORM8-Signaturen ohne Längen-Overshoot scannen
      while (i + 22 <= bytes.length) {
        if (
          bytes[i] === 0x46 && // 'F'
          bytes[i + 1] === 0x4F && // 'O'
          bytes[i + 2] === 0x52 && // 'R'
          bytes[i + 3] === 0x4D // 'M'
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

      // Exakte Abschnittsgrenzen anhand des nächsten Chunks bestimmen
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

    function parseMo1Form8(bytes, chunk) {
      // LAWO FORM8 Font-Header liegt typischerweise bei payloadStart + 10
      // Selbstverifizierende Suche über charCount === lastChar - firstChar + 1
      let fh = -1;
      const candidates = [chunk.payloadStart + 10];
      for (let off = chunk.payloadStart; off <= Math.min(chunk.payloadStart + 32, chunk.chunkEnd - 40); off++) {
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
          lastC > firstC &&
          cnt === (lastC - firstC + 1) &&
          bpr >= 1 && bpr <= 1024 &&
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
      const bytesPerRow = (bytes[fh + 28] << 8) | bytes[fh + 29];
      const bitmapOffset = (bytes[fh + 30] << 8) | bytes[fh + 31];

      const tableStart = fh + 38;
      const tableEnd = tableStart + charCount * 3;
      const bitmapStart = fh + bitmapOffset;
      const bitmapSize = bytesPerRow * height;

      // Optionale Symbol-Namen zwischen Zeichentabelle und Bitmap auslesen
      // Beispiel: "*Reiter\0+Park & Ride\0-Airport rund\0..."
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

      if (isSymbolFont) {
        for (let idx = 0; idx < charCount; idx++) {
          const entryOff = tableStart + idx * 3;
          const width = bytes[entryOff];
          const bitOff = (bytes[entryOff + 1] << 8) | bytes[entryOff + 2];
          if (width < 1 || width > 255) continue;

          const charCode = firstChar + idx;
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

          if (!hasLitPixel) continue;

          glyphs.set(charCode, {
            charCode,
            charText: decodeCp850(new Uint8Array([charCode])),
            label: glyphNames.get(charCode) || '',
            fontName,
            bmp: {
              width,
              height,
              bytesPerRow: outBpr,
              data: outData
            }
          });
        }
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

      // Font-Slots im 16-Byte-Raster auslesen (z. B. Slot 0 = SYSTEM.S07, Slot 8 = BASLASYM.F24)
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

          // Endemarkierung innerhalb des Datensatzes
          if (b === 0x80 && cur + 2 >= recEnd) break;

          // 0x48 ('H') = Seitenwechsel / Invertierung:
          // Prüfen, ob 0x48 ein 1-Byte-Präfix oder b0 des 6-Byte-Blockheaders ist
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

    function parseMo1(arrayBuffer) {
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
      const mo1SymbolGlyphs = [];
      let symFontOrder = 0;

      // 1. Alle FORM8-Font-Chunks zuerst parsen (inkl. Symbol-Bitmaps)
      for (const ch of chunks) {
        if (ch.type !== '8') continue;
        const parsedFont = parseMo1Form8(bytes, ch);
        const fIdx = Object.keys(fonts).length;
        if (parsedFont) {
          fonts[fIdx] = { index: fIdx, name: parsedFont.fontName, height: parsedFont.height };
          form8ByName.set(parsedFont.fontName, parsedFont);
          if (parsedFont.projName) form8ByName.set(parsedFont.projName, parsedFont);

          if (parsedFont.isSymbolFont && parsedFont.glyphs.size > 0) {
            const order = symFontOrder++;
            parsedFont._symOrder = order;
            meta.mo1SymbolFontNames.push(parsedFont.fontName);

            for (const glyph of parsedFont.glyphs.values()) {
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

      // 2. Anzeigen nach Adress-Maske gruppieren
      const byMask = new Map();
      const ensureGroup = mask => {
        if (!byMask.has(mask)) {
          byMask.set(mask, {
            mask,
            form0: null,
            form2: null,
            form6: null
          });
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
          records: zParsed.records,
          lineRecords: lParsed.records
        });
      }

      if (signs.length === 0 || signs.every(s => s.records.size === 0)) {
        throw new Error('In dieser .mo1 Datei wurden keine FORM0-Zieldaten gefunden.');
      }

      return { format: 'MO1', meta, fonts, signs, mo1SymbolGlyphs };
    }

    function parseFileBuffer(arrayBuffer, fileName) {
      const bytes = new Uint8Array(arrayBuffer);
      const isMo1Ext = /\.mo1$/i.test(fileName || '');

      // Automatische Erkennung anhand der Magic-Bytes
      let hasFormMagic = false;
      const scanLimit = Math.min(bytes.length - 6, 128);
      for (let i = 0; i < scanLimit; i++) {
        if (
          bytes[i] === 0x46 && bytes[i + 1] === 0x4F &&
          bytes[i + 2] === 0x52 && bytes[i + 3] === 0x4D
        ) {
          hasFormMagic = true;
          break;
        }
      }

      if (hasFormMagic || (isMo1Ext && bytes[0] !== 0x52)) {
        return parseMo1(arrayBuffer);
      }
      if (bytes.length >= 0xC4 && bytes[0] === 0x52) {
        return parseNtd(arrayBuffer);
      }
      throw new Error('Unbekanntes Dateiformat. Unterstützt werden GORBA .ntd und LAWO .mo1 Dateien.');
    }

    // ============================================================
    // 3. Zeilen-Aufbereitung, Linien-Extraktion & Symbol-Index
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

    function extractDisplayData(record, opts) {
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

      let detectedLine = '';
      let lineBlockRef = null;

      if (opts.stripLine && allTextBlocks.length >= 2) {
        let lineRe;
        try {
          lineRe = new RegExp(opts.lineRegex);
        } catch (_) {
          lineRe = /^[A-Za-z]?\d{1,4}[A-Za-z]?$/;
        }

        const firstPhase = phases[0] || allTextBlocks;
        const candidates = firstPhase.filter(tb => {
          const cleaned = tb.text.trim();
          if (!cleaned || !lineRe.test(cleaned)) return false;
          if (tb.x > opts.lineMaxX) return false;
          const others = allTextBlocks.filter(o => o !== tb);
          return others.length > 0 && others.every(o => o.x >= tb.x + 12);
        });

        if (candidates.length === 1) {
          lineBlockRef = candidates[0];
          detectedLine = lineBlockRef.text.trim();
        }
      }

      const phaseTexts = phases
        .map(p => p.filter(b => b !== lineBlockRef))
        .map(p => formatPhaseBlocks(p, opts))
        .filter(Boolean);

      let finalText = '';
      if (phaseTexts.length === 1) {
        finalText = phaseTexts[0];
      } else if (phaseTexts.length > 1) {
        const mode = opts.periodicMode || 'alternate';
        if (mode === 'alternate') {
          // Echter Excel Alt+Enter Zeilenumbruch (\n) -> wird in CSV automatisch als "..." exportiert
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
        const base = fontName.split('.')[0];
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

      // Bei .mo1 Dateien zusätzlich ALLE Symbol-Glyphen aus den FORM8 Symbol-Fonts bereitstellen
      if (state.parsed && state.parsed.format === 'MO1' && Array.isArray(state.parsed.mo1SymbolGlyphs)) {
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

      const frontAddr = parseInt($('selFront').value, 10);
      const sideAddr = parseInt($('selSide').value, 10);

      const frontSign = state.parsed.signs.find(s => s.addr === frontAddr);
      const sideSign = state.parsed.signs.find(s => s.addr === sideAddr);

      const znrSet = new Set();
      if (frontSign) frontSign.records.forEach((_, k) => znrSet.add(k));
      if (sideSign) sideSign.records.forEach((_, k) => znrSet.add(k));
      const isMo1 = state.parsed && state.parsed.format === 'MO1';
      const opts = {
        stripLine: $('chkStripLine').checked,
        ibisUmlauts: isMo1 ? false : $('chkIbisUmlauts').checked,
        trim: $('chkTrim').checked,
        periodicMode: $('selPeriodicMode') ? $('selPeriodicMode').value : 'alternate',
        lineRegex: $('inpLineRegex').value.trim() || '^[A-Za-z]?\\d{1,4}[A-Za-z]?$',
        lineMaxX: parseInt($('inpLineMaxX').value, 10) || 12
      };

      const sortedZnrs = [...znrSet].sort((a, b) => a - b);
      const getMo1Line = (sign, znr) => {
        if (!sign || !sign.lineRecords) return '';
        const rec = sign.lineRecords.get(znr);
        if (!rec || !rec.blocks) return '';
        return rec.blocks
          .filter(b => b.type === 'text')
          .map(b => b.text.trim())
          .filter(Boolean)
          .join(' ');
      };

      state.rows = sortedZnrs.map(znr => {
        const fData = extractDisplayData(frontSign ? frontSign.records.get(znr) : null, opts);
        const sData = extractDisplayData(sideSign ? sideSign.records.get(znr) : null, opts);
        const mo1Line = getMo1Line(frontSign, znr) || getMo1Line(sideSign, znr);
        return {
          znr,
          line: fData.line || sData.line || mo1Line || '',
          side: sData.text,
          front: fData.text,
          sideBmp: sData.hasBmp,
          frontBmp: fData.hasBmp,
          frontBmps: fData.bmps,
          sideBmps: sData.bmps,
          frontPhases: fData.phaseCount,
          sidePhases: sData.phaseCount,
          isPeriodic: fData.isPeriodic || sData.isPeriodic || fData.phaseCount > 1 || sData.phaseCount > 1
        };
      });

      buildSymbolIndex(frontAddr, sideAddr);
      renderStats();
      renderSymbols();
      renderTable();
      updateRawPreview();
    }

    // ============================================================
    // 4. 1-Bit BMP-Encoder, Canvas-Renderer & ZIP-Packer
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
      const theme = $('selBmpTheme').value;
      const bytes = encodeBmp1Bit(sym, theme);
      const fname = makeSymbolFileName(sym, 'bmp', specificZnr);
      triggerBlobDownload(new Blob([bytes], { type: 'image/bmp' }), fname);
      showToast(`Bitmap gespeichert: ${fname}`);
    }

    function downloadSinglePng(sym, specificZnr = null) {
      const theme = $('selBmpTheme').value;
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

    function downloadAllSymbolsZip() {
      if (!state.symbols.length) return;
      const theme = $('selBmpTheme').value;
      const mode = $('selBmpZipMode').value;
      const base = (state.fileName || 'export').replace(/\.(ntd|mo1)$/i, '');

      const entries = [];
      const addedNames = new Set();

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

      for (const sym of state.symbols) {
        const bmpBytes = encodeBmp1Bit(sym, theme);
        const znrs = getSymbolUniqueZnrs(sym);
        if (mode === 'per_znr' && znrs.length > 0) {
          for (const znr of znrs) {
            const zipPath = uniqueZipPath(`Symbols/${makeSymbolFileName(sym, 'bmp', znr)}`);
            entries.push({ name: zipPath, data: bmpBytes });
          }
        } else {
          const zipPath = uniqueZipPath(`Symbols/${makeSymbolFileName(sym, 'bmp', null)}`);
          entries.push({ name: zipPath, data: bmpBytes });
        }
      }

      const mapCsvText = '\uFEFF' + buildSymbolMapCsv(mode);
      entries.push({
        name: 'symbole_mapping.csv',
        data: new TextEncoder().encode(mapCsvText)
      });

      const zipBlob = buildZip(entries);
      const zipName = `${base}_symbole_bmp.zip`;
      triggerBlobDownload(zipBlob, zipName);
      showToast(`ZIP gespeichert: ${zipName} (${entries.length - 1} Bitmaps in Symbols/ + Mapping-CSV)`);
    }

    // ============================================================
    // 5. UI-Rendering (Metadaten, Statistik, Symbole, Tabelle)
    // ============================================================
    function renderMeta() {
      const { format, meta, signs, fonts } = state.parsed;
      const badgeClass = 'font-mono text-xs px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300';
      const fmtBadge = format === 'MO1'
        ? '<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300">LAWO .mo1</span>'
        : '<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300">GORBA .ntd</span>';

      const hdrFmt = $('headerFormatBadge');
      if (hdrFmt) {
        hdrFmt.textContent = format === 'MO1' ? 'LAWO .mo1 aktiv' : 'GORBA .ntd aktiv';
      }

      const items = [
        fmtBadge,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300">${escHtml(state.fileName)}</span>`
      ];
      if (meta.vehicle) items.push(`<span class="${badgeClass}">Fahrzeug: ${escHtml(meta.vehicle)}</span>`);
      if (meta.db && format === 'MO1') items.push(`<span class="${badgeClass}">Betrieb: ${escHtml(meta.db)}</span>`);
      if (meta.prog) items.push(`<span class="${badgeClass}">${escHtml(meta.prog)}</span>`);
      if (meta.date) items.push(`<span class="${badgeClass}">Datum: ${escHtml(meta.date)}</span>`);
      items.push(`<span class="${badgeClass}">Anzeigen: ${signs.length}</span>`);
      items.push(`<span class="${badgeClass}">Fonts: ${Object.keys(fonts).length}</span>`);
      if (meta.mo1LineCount) items.push(`<span class="${badgeClass}">FORM2 Linien: ${meta.mo1LineCount}</span>`);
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
          return `<span class="font-mono text-xs px-2.5 py-1 rounded-lg border ${colorCls}">` +
            `<strong class="font-semibold">Adr. ${s.addr} (${escHtml(s.name)}):</strong> ${dimText} ` +
            `<span class="opacity-75">(${s.records.size} Ziele)</span>` +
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

      $('statsItems').innerHTML = [
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300">${total} Ziele</span>`,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">${withLine} mit Linie</span>`,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300">${twoLine} zweizeilig</span>`,
        `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">${diffs} Front ≠ Seite</span>`,
        symCount ? `<span class="font-mono text-xs px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-300">${symCount} Symbole</span>` : ''
      ].filter(Boolean).join('');
    }

    function renderSymbols() {
      const count = state.symbols.length;
      const hasSymbols = count > 0;

      $('btnDlBmpZip').disabled = !hasSymbols;
      $('btnDlBmpZipLabel').textContent = hasSymbols ? `Symbole (${count})` : 'Symbole (.zip)';
      $('symbolsSection').classList.toggle('hidden', !hasSymbols);

      if (!hasSymbols) {
        $('symbolsGrid').innerHTML = '';
        return;
      }

      const totalUsages = state.symbols.reduce((s, x) => s + getSymbolUniqueZnrs(x).length, 0);
      $('symbolsCountBadge').textContent = `${count} eindeutige Symbole • ${totalUsages} Ziel-Zuordnungen`;

      const theme = $('selBmpTheme').value;
      const grid = $('symbolsGrid');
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
        if (q) {
          const hay = `${r.znr} ${r.line} ${r.side} ${r.front}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function renderTable() {
      const list = getFilteredRows();
      const tbody = $('tbody');

      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-10 px-4 text-center text-slate-500">Keine Einträge für diesen Filter gefunden.</td></tr>`;
        return;
      }

      const theme = $('selBmpTheme').value;
      const symByAddr = new Map(state.symbols.map(s => [s.addr, s]));

      tbody.innerHTML = list.map(r => {
        const badges = [];
        if (r.front.includes('$$') || r.side.includes('$$')) {
          badges.push('<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">2-zeilig</span>');
        }
        const maxPhases = Math.max(r.frontPhases || 0, r.sidePhases || 0);
        if (maxPhases > 1) {
          badges.push(`<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30" title="Periodic-/Wechselziel mit ${maxPhases} Phasen">Wechsel ${maxPhases}×</span>`);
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

        return `
          <tr data-znr="${r.znr}" class="hover:bg-slate-800/40 transition-colors">
            <td class="py-1.5 px-3 font-mono text-xs text-slate-500 align-top pt-2.5">rec</td>
            <td class="py-1.5 px-3 font-mono text-xs sm:text-sm font-semibold text-blue-300 align-top pt-2">${r.znr}</td>
            <td class="py-1.5 px-3 align-top">
              <input data-field="line" value="${escHtml(r.line)}" placeholder="—"
                class="cell-edit w-20 font-mono text-xs sm:text-sm font-semibold text-emerald-300 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-emerald-500 rounded-lg px-2 py-1 outline-none" />
            </td>
            <td class="py-1.5 px-3 align-top">
              <textarea data-field="side" rows="${sideRows}" placeholder="(leer)"
                class="cell-edit w-full font-mono text-xs sm:text-sm text-slate-100 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-blue-500 rounded-lg px-2 py-1 outline-none">${escHtml(r.side)}</textarea>
            </td>
            <td class="py-1.5 px-3 align-top">
              <textarea data-field="front" rows="${frontRows}" placeholder="(leer)"
                class="cell-edit w-full font-mono text-xs sm:text-sm text-slate-100 bg-transparent hover:bg-slate-800/70 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-blue-500 rounded-lg px-2 py-1 outline-none">${escHtml(r.front)}</textarea>
            </td>
            <td class="py-1.5 px-3 whitespace-nowrap align-top pt-2">
              <div class="flex items-center gap-1">${badges.join('')}</div>
            </td>
          </tr>
        `;
      }).join('');
    }

    // ============================================================
    // 6. CSV-Generierung & Encoding (UTF-8 / Windows-1252)
    // ============================================================
    function csvEscape(val, delim) {
      const s = String(val ?? '');
      if (s.includes(delim) || s.includes('"') || s.includes('\n') || s.includes('\r')) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    }

    function buildCsv1() {
      const d = $('selCsv1Delim').value;
      const header = ['atr', ' BASIS_VERSION', ' ZNR_NR', ' FAHRERKURZTEXT', ' SEITENTEXT', ' ZNR_TEXT', ' ZNR_CODE'].join(d);
      const lines = [header];

      for (const r of state.rows) {
        lines.push([
          'rec',
          '',
          r.znr,
          '',
          csvEscape(r.side, d),
          csvEscape(r.front, d),
          ''
        ].join(d));
      }
      return lines.join('\r\n') + '\r\n';
    }

    function buildCsv2() {
      const onlyWithData = $('chkCsv2OnlyWithLine').checked;
      const withHeader = $('chkCsv2Header').checked;
      const includeSymbols = $('chkCsv2IncludeSymbols').checked;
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
          lines.push(`${r.znr};${r.line};${symCol}`);
        } else {
          lines.push(`${r.znr};${r.line}`);
        }
      }
      return lines.join('\r\n') + (lines.length ? '\r\n' : '');
    }

    function updateRawPreview() {
      const includeSymbols = $('chkCsv2IncludeSymbols').checked;
      const hintEl = $('rawCsv2HeaderHint');
      if (hintEl) {
        hintEl.textContent = includeSymbols ? '#Destinfo;#linie;#Symbole' : '#Destinfo;#linie';
      }
      if (!state.showRaw || !state.parsed) return;
      $('rawCsv1').value = buildCsv1();
      $('rawCsv2').value = buildCsv2();
    }

    function encodeForDownload(text) {
      const mode = $('selEncoding').value;
      if (mode === 'win1252') {
        const out = new Uint8Array(text.length);
        for (let i = 0; i < text.length; i++) {
          const cp = text.charCodeAt(i);
          if (cp <= 0xFF) out[i] = cp;
          else if (WIN1252_EXTRA[cp]) out[i] = WIN1252_EXTRA[cp];
          else out[i] = 0x3F;
        }
        return new Blob([out], { type: 'text/csv;charset=windows-1252' });
      }
      const prefix = mode === 'utf8bom' ? '\uFEFF' : '';
      return new Blob([prefix + text], { type: 'text/csv;charset=utf-8' });
    }

    function downloadCsv(text, suffix) {
      const base = (state.fileName || 'export').replace(/\.(ntd|mo1)$/i, '');
      const blob = encodeForDownload(text);
      triggerBlobDownload(blob, `${base}_${suffix}.csv`);
      showToast(`Heruntergeladen: ${base}_${suffix}.csv`);
    }

    // ============================================================
    // 7. Datei-Upload & Event-Listener
    // ============================================================
    function populateSignSelects(signs) {
      const options = ['<option value="-1">— Keine / Leer —</option>']
        .concat(signs.map(s => {
          const dim = (s.height && s.width) ? ` · ${s.height}×${s.width} px` : '';
          return `<option value="${s.addr}">Adr. ${s.addr} — ${escHtml(s.name)}${dim} (${s.records.size} Ziele)</option>`;
        }))
        .join('');

      $('selFront').innerHTML = options;
      $('selSide').innerHTML = options;

      const has1 = signs.some(s => s.addr === 1);
      const has2 = signs.some(s => s.addr === 2);
      $('selFront').value = has1 ? '1' : (signs[0] ? String(signs[0].addr) : '-1');
      $('selSide').value = has2 ? '2' : (signs[1] ? String(signs[1].addr) : '-1');
    }

    async function handleFile(file) {
      if (!file) return;
      hideError();
      try {
        const buf = await file.arrayBuffer();
        state.fileName = file.name;
        state.symbolNames = {};
        state.parsed = parseFileBuffer(buf, file.name);

        populateSignSelects(state.parsed.signs);
        renderMeta();

        $('controlsPanel').classList.remove('hidden');
        $('metaBar').classList.remove('hidden');
        $('toolbar').classList.remove('hidden');

        $('btnDlCsv1').disabled = false;
        $('btnDlCsv2').disabled = false;
        $('btnCopyCsv1').disabled = false;
        $('btnCopyCsv2').disabled = false;

        rebuildRows();
        showToast(`${file.name} (${state.parsed.format}) erfolgreich geladen — ${state.rows.length} Ziele`);
      } catch (err) {
        console.error(err);
        showError(err.message || 'Unbekannter Fehler beim Lesen der Datei.');
      }
    }

    // Versionierung direkt beim Start rendern
    renderVersionInfo();

    // Changelog-Modal Events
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

    if (fi) {
      fi.addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (file) handleFile(file);
        e.target.value = '';
      });
    }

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

    [
      'selFront', 'selSide', 'selCsv1Delim', 'selPeriodicMode',
      'chkStripLine', 'chkIbisUmlauts', 'chkTrim',
      'chkCsv2IncludeSymbols', 'chkCsv2OnlyWithLine', 'chkCsv2Header',
      'inpLineRegex', 'inpLineMaxX'
    ].forEach(id => {
      $(id)?.addEventListener('change', () => {
        rebuildRows();
        updateRawPreview();
      });
    });
    $('inpLineRegex')?.addEventListener('input', rebuildRows);

    $('selBmpTheme')?.addEventListener('change', () => {
      renderSymbols();
      renderTable();
    });
    $('btnDlBmpZip')?.addEventListener('click', downloadAllSymbolsZip);
    $('btnDlBmpZip2')?.addEventListener('click', downloadAllSymbolsZip);
    $('btnDlBmpMapCsv')?.addEventListener('click', () => {
      if (!state.symbols.length) return;
      const mode = $('selBmpZipMode').value;
      downloadCsv(buildSymbolMapCsv(mode), 'symbole_mapping');
    });
    $('btnToggleSymbols')?.addEventListener('click', () => {
      state.symbolsOpen = !state.symbolsOpen;
      $('symbolsGrid').classList.toggle('hidden', !state.symbolsOpen);
      $('btnToggleSymbols').textContent = state.symbolsOpen ? 'Ausblenden' : 'Einblenden';
    });

    $('symbolsGrid')?.addEventListener('click', e => {
      const jumpBtn = e.target.closest('[data-jump-znr]');
      if (jumpBtn) {
        const znr = jumpBtn.dataset.jumpZnr;
        state.filter = 'all';
        state.search = znr;
        $('inpSearch').value = znr;
        document.querySelectorAll('.pill').forEach(p => {
          const isAll = p.dataset.filter === 'all';
          p.className = isAll
            ? 'pill active px-3 py-1.5 rounded-full text-xs font-medium bg-blue-600/20 text-blue-300 border border-blue-500/40 cursor-pointer'
            : 'pill px-3 py-1.5 rounded-full text-xs font-medium bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700 cursor-pointer';
        });
        renderTable();
        $('tbody').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

    $('tbody')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-row-bmp-id]');
      if (!btn) return;
      const sym = state.symbols.find(s => s.id === parseInt(btn.dataset.rowBmpId, 10));
      if (sym) downloadSingleBmp(sym);
    });

    $('filterPills')?.addEventListener('click', e => {
      const btn = e.target.closest('.pill');
      if (!btn) return;
      document.querySelectorAll('.pill').forEach(p => {
        p.className = 'pill px-3 py-1.5 rounded-full text-xs font-medium bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700 cursor-pointer';
      });
      btn.className = 'pill active px-3 py-1.5 rounded-full text-xs font-medium bg-blue-600/20 text-blue-300 border border-blue-500/40 cursor-pointer';
      state.filter = btn.dataset.filter;
      renderTable();
    });

    $('inpSearch')?.addEventListener('input', e => {
      state.search = e.target.value;
      renderTable();
    });

    $('btnToggleRaw')?.addEventListener('click', () => {
      state.showRaw = !state.showRaw;
      $('rawPreviewPanel').classList.toggle('hidden', !state.showRaw);
      $('btnToggleRaw').textContent = state.showRaw ? 'CSV-Rohtext ausblenden' : 'CSV-Rohtext anzeigen';
      updateRawPreview();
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
        renderStats();
        updateRawPreview();
      }
    });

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
