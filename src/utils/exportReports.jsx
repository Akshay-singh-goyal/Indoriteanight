export function exportRowsToCsv(filename, rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    const safe = /^[=+\-@\t]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export function exportPrintablePdf(title, subtitle, summaryCards = [], rows = []) {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;

  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const cardsHtml = summaryCards
    .map(
      (c) =>
        `<div style="border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;background:#f9fafb;min-width:150px;">
          <div style="font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;">${escapeHtml(c.label)}</div>
          <div style="font-size:18px;color:#111827;font-weight:800;margin-top:4px;">${escapeHtml(c.value)}</div>
        </div>`
    )
    .join('');

  const tableHtml =
    headers.length > 0
      ? `<table style="width:100%;border-collapse:collapse;margin-top:18px;font-size:12px;">
          <thead>
            <tr>${headers
              .map(
                (h) =>
                  `<th style="text-align:left;padding:9px 10px;background:#111827;color:#ffffff;border:1px solid #111827;">${escapeHtml(h)}</th>`
              )
              .join('')}</tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r, idx) =>
                  `<tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f9fafb'};">${headers
                    .map(
                      (h) =>
                        `<td style="padding:8px 10px;border:1px solid #e5e7eb;color:#1f2937;">${escapeHtml(
                          r[h]
                        )}</td>`
                    )
                    .join('')}</tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const safeTitle = escapeHtml(title);
  const safeSubtitle = escapeHtml(subtitle || `Generated on ${new Date().toLocaleString('en-IN')}`);

  win.document.write(`<!doctype html>
  <html>
    <head>
      <title>${safeTitle}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
        h1 { margin: 0 0 4px 0; font-size: 22px; color: #dc2626; }
        p.sub { margin: 0 0 18px 0; font-size: 13px; color: #6b7280; }
        .cards { display: flex; flex-wrap: wrap; gap: 10px; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <h1>${safeTitle}</h1>
          <p class="sub">${safeSubtitle}</p>
        </div>
        <button onclick="window.print()" style="padding:8px 14px;background:#dc2626;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Print / Save PDF</button>
      </div>
      <div class="cards">${cardsHtml}</div>
      ${tableHtml}
    </body>
  </html>`);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}