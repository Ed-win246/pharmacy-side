const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[c]));

const money = (v) => Number(v || 0).toLocaleString();

export function printReceipt(r) {
    const now = new Date();
    const dateText = now.toLocaleDateString(undefined, { day: '2-digit', month: 'long', year: 'numeric' });
    const timeText = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const rows = r.items.map((item) => `
        <tr>
            <td>${esc(item.quantity)}</td>
            <td>${esc(item.name)} <span class="s">(${esc(item.unit)})</span></td>
            <td class="r">${money(item.total)}</td>
        </tr>`).join('');

    const html = `<!doctype html>
    <html><head><meta charset="utf-8"><title>Payment Receipt</title>
    <style>
        @page { size: 80mm 297mm; margin: 4mm; }
        body {  color: #000; font: 12px 'Courier New', monospace; line-height:1.35; }
        .c { text-align: center; }
        .r { text-align: right; }
        .b { font-weight: bold; }
        .s { font-size: 10px; }
        h1 { margin: 0 0 4px; font-size: 15px; text-align: center; }
        h2 { margin: 4px 0; font-size: 13px; text-align: center; }
        table { width: 100%; border-collapse: collapse; }
        th { padding-bottom: 2px; border-bottom: 1px dashed #000; text-align: left; }
        td { padding: 4px 2px; vertical-align: top; }
        hr { margin: 6px 0; border: 0; border-top: 1px dashed #000; }
        .sign { margin-top: 28px; }
        p { margin: 4px 0; }
        .receipt-footer {
            break-inside: avoid;
            page-break-inside: avoid;
        }
    </style></head>

    <body>
        <h1>${esc(r.shopName || 'Pharmacy')}</h1>
        <h2>PAYMENT RECEIPT</h2>
        <p class="s">${esc(dateText)} &middot; ${esc(timeText)}</p>
        <hr>
        <table>
            <thead>
                <tr><th style="width:14%">Qty</th><th>Item Name</th><th class="r" style="width:28%">Price</th></tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <hr>

        <table>
            <tr class="b">
                <td>Total</td>
                <td class="r">${money(r.total)}</td>
            </tr>
            <tr>
                <td>Amount paid</td>
                <td class="r">${money(r.paid)}</td>
            </tr>
            <tr>
                <td>Balance</td>
                <td class="r">${money(r.balance)}</td>
            </tr>
            <tr>
                <td>Payment Option: </td>
                <td class="r"> ${esc(r.payment_option)}</td>
            </tr>
        </table>
        <hr>


        <div class="sign">Signature: ..............................</div>
        <p style="margin-top:10px">Served by: ${esc(r.printedBy)}</p>
        <hr>

        <div class="receipt-footer">
        <p class="c b">Thank you for supporting us!</p>
        <p class="c s">Printed via PharmaTech Solutions</p>
        <p class="c s">www.pharmatechsolutions.com</p>
        </div>

    </body>
    </html>`;

    const frame = document.createElement('iframe');
    Object.assign(frame.style, {
        position: 'fixed',
        right: '0',
        bottom: '0',
        width: '0',
        height: '0',
        border: '0',
    });
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    frame.contentWindow.onafterprint = () => setTimeout(() => frame.remove(), 500);
    setTimeout(() => {
        frame.contentWindow.focus();
        frame.contentWindow.print();
    }, 250);

    setTimeout(() => frame.remove(), 5 * 60 * 1000);
}