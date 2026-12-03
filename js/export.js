/* Panorama Pro · exportación: Excel (.xlsx real, varias hojas), Word (.doc), CSV, copia JSON. Sin librerías. */
(function () {
  'use strict';

  function download(name, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ---------- ZIP (sin compresión) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
    const now = new Date(), dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff, dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dt, true); lh.setUint16(12, dd, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dt, true); ch.setUint16(14, dd, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, p) => s + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }

  /* ---------- XLSX ---------- */
  const x = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const safeSheet = (n, used) => { let s = String(n).replace(/[\[\]:*?/\\]/g, ' ').slice(0, 31) || 'Hoja'; let k = 2, b = s; while (used.has(s)) s = b.slice(0, 28) + ' ' + k++; used.add(s); return s; };

  /** sheets: [{name, title?, subtitle?, columns:[{label, key, type:'text'|'number'|'money'|'pct'|'date', width}], rows:[obj]}] */
  function xlsx(filename, sheets) {
    const used = new Set();
    sheets = sheets.map(s => ({ ...s, name: safeSheet(s.name, used) }));
    const sheetXml = s => {
      let r = 1; const out = [];
      const cell = (c, v, style = 0, type = 'text') => {
        const ref = col(c) + r;
        if (v === null || v === undefined || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return style ? `<c r="${ref}" s="${style}"/>` : '';
        if (type !== 'text' && type !== 'date' && Number.isFinite(Number(v)) && v !== true && v !== false) return `<c r="${ref}" s="${style}"><v>${Number(v)}</v></c>`;
        return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
      };
      if (s.title) { out.push(`<row r="${r}" ht="26" customHeight="1">${cell(0, s.title, 3)}</row>`); r++; }
      if (s.subtitle) { out.push(`<row r="${r}">${cell(0, s.subtitle, 6)}</row>`); r++; }
      if (s.title || s.subtitle) r++;
      const headRow = r;
      out.push(`<row r="${r}" ht="22" customHeight="1">${s.columns.map((c, i) => cell(i, c.label, 1)).join('')}</row>`); r++;
      s.rows.forEach(row => {
        out.push(`<row r="${r}">${s.columns.map((c, i) => { const v = typeof c.key === 'function' ? c.key(row) : row[c.key]; const st = { number: 2, money: 4, pct: 5 }[c.type] || 0; return cell(i, c.type === 'pct' && Number.isFinite(+v) ? +v / 100 : v, st, c.type || 'text'); }).join('')}</row>`); r++;
      });
      if (s.totals) {
        out.push(`<row r="${r}">${s.columns.map((c, i) => { if (i === 0) return cell(i, 'Total', 1); if (!s.totals.includes(c.key)) return cell(i, '', 1); const L = col(i); return `<c r="${L}${r}" s="7"><f>SUM(${L}${headRow + 1}:${L}${r - 1})</f></c>`; }).join('')}</row>`); r++;
      }
      const cols = s.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || Math.min(48, Math.max(12, String(c.label).length + 4))}" customWidth="1"/>`).join('');
      const last = col(Math.max(0, s.columns.length - 1));
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${out.join('')}</sheetData>${s.rows.length ? `<autoFilter ref="A${headRow}:${last}${headRow + s.rows.length}"/>` : ''}</worksheet>`;
    };
    const brand = PP.theme.colors(PP.co()).brand.replace('#', '').toUpperCase();
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF${brand}"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF627567"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF${brand}"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF999999"/></top><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/></cellXfs>
</styleSheet>`;
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: styles },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) }))
    ];
    const blob = zip(files);
    download(filename.endsWith('.xlsx') ? filename : filename + '.xlsx', new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  }

  /* ---------- Word (.doc basado en HTML, abre en Word / LibreOffice / Google Docs) ---------- */
  function doc(filename, title, bodyHtml) {
    const c = PP.co() || {}, brand = PP.theme.colors(c).brand;
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${PP.esc(title)}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#1d3328}h1{font-family:Georgia,serif;color:${brand};font-size:24pt;margin:0 0 4pt}h2{color:${brand};font-size:15pt;border-bottom:2px solid ${brand};padding-bottom:3pt;margin-top:20pt}h3{font-size:12pt;margin:12pt 0 4pt}table{border-collapse:collapse;width:100%;margin:6pt 0}th{background:${brand};color:#fff;text-align:left;padding:5pt;font-size:10pt}td{border-bottom:1px solid #d9ddd5;padding:5pt;font-size:10pt}.r{text-align:right}.muted{color:#627567}.kpi td{border:0;padding:8pt;background:#f2f3ec}.kpi b{font-size:16pt;color:${brand}}.note{background:#f4f2ea;padding:8pt;border-left:3px solid ${brand}}</style></head>
<body><table style="border:0"><tr>${c.logo ? `<td style="border:0;width:70pt"><img src="${c.logo}" width="60" height="60"></td>` : ''}<td style="border:0"><h1>${PP.esc(title)}</h1><div class="muted">${PP.esc(c.name || '')}${c.nit ? ' · NIT ' + PP.esc(c.nit) : ''} · ${PP.fmt.date(PP.today())}</div></td></tr></table>${bodyHtml}
<p class="muted" style="margin-top:24pt;font-size:9pt">Generado con Panorama. Las cifras de simulación son estimaciones basadas en los datos y supuestos registrados por la empresa.</p></body></html>`;
    download(filename.endsWith('.doc') ? filename : filename + '.doc', new Blob(['﻿' + html], { type: 'application/msword' }));
  }

  /* ---------- CSV ---------- */
  function csv(filename, columns, rows) {
    const esc = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const text = [columns.map(c => esc(c.label)).join(';'), ...rows.map(r => columns.map(c => esc(typeof c.key === 'function' ? c.key(r) : r[c.key])).join(';'))].join('\r\n');
    download(filename.endsWith('.csv') ? filename : filename + '.csv', new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  }

  function json(filename, obj) { download(filename, new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); }

  /* Botón "Exportar" estándar: Excel o CSV de una tabla */
  function menu(getSpec) {
    return PP.h('div', { class: 'row', style: { gap: '6px' } },
      PP.btn('Excel', () => { const s = getSpec(); xlsx(s.file, [s]); PP.toast('Excel generado'); }, 'ghost sm', 'sheet'),
      PP.btn('CSV', () => { const s = getSpec(); csv(s.file, s.columns, s.rows); }, 'ghost sm', 'download'));
  }

  const slug = s => String(s || 'panorama').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  PP.exp = { xlsx, doc, csv, json, download, menu, slug };
})();
