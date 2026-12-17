const {
  formatRupiahExact,
  formatRupiahDecimal,
  parseSizeRows,
  drawExactHeader,
  drawPaymentAndSignature,
} = require("./pdfHelpers");

function renderInvoicePelunasan(doc, docData) {
  const leftX = 36;
  const rightX = 559;
  const tableW = rightX - leftX;

  drawExactHeader(doc, docData, {
    docTitle: "INVOICE",
    numberLabel: "invoice#",
    termsText: "PELUNASAN",
  });

  const tableTop = 212;
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("SIZE", leftX + 2, tableTop)
    .text("Description", leftX + 75, tableTop)
    .text("QTY", leftX + 320, tableTop, { width: 45, align: "center" })
    .text("Rate", leftX + 375, tableTop, { width: 70, align: "right" })
    .text("Total", leftX + 450, tableTop, { width: 70, align: "right" });

  doc
    .moveTo(leftX, tableTop + 14)
    .lineTo(rightX, tableTop + 14)
    .lineWidth(0.6)
    .strokeColor("#9CA3AF")
    .stroke();
  doc.rect(leftX, tableTop + 15, tableW, 10).fill("#D9D9D9");

  const rows = parseSizeRows(docData);
  let rowY = tableTop + 29;

  rows.forEach((item) => {
    doc
      .fillColor("#000000")
      .font("Helvetica")
      .fontSize(8.2)
      .text(item.size, leftX + 2, rowY, { width: 68 })
      .text(item.description, leftX + 75, rowY, { width: 240 })
      .text(String(item.qty), leftX + 320, rowY, { width: 45, align: "center" })
      .text(formatRupiahExact(item.rate), leftX + 375, rowY, {
        width: 70,
        align: "right",
      })
      .text(formatRupiahExact(item.total), leftX + 450, rowY, {
        width: 70,
        align: "right",
      });

    doc
      .moveTo(leftX, rowY + 13)
      .lineTo(rightX, rowY + 13)
      .lineWidth(0.3)
      .strokeColor("#E5E7EB")
      .stroke();

    rowY += 16;
  });

  const bottomTableY = Math.max(rowY + 85, 425);
  doc
    .moveTo(leftX, bottomTableY)
    .lineTo(rightX, bottomTableY)
    .lineWidth(1.2)
    .strokeColor("#4B5563")
    .stroke();

  const subtotal = Number(docData.subtotal) || Number(docData.total_order) || 0;
  const discount = Number(docData.discount) || 0;
  const totalOrder = Number(docData.total_order) || subtotal - discount;
  const amountDue = Number(docData.amount_due);
  const balanceDue =
    docData.amount_due != null &&
    docData.amount_due !== "" &&
    Number.isFinite(amountDue)
    ? amountDue
    : Math.round(totalOrder * 0.5);
  const partialPaid = Math.max(0, totalOrder - balanceDue);

  const calcLabelX = 365;
  const calcValX = 450;
  const calcValW = 105;
  let calcY = bottomTableY + 8;

  const summaryRows = [
    { label: "Subtotal", val: formatRupiahExact(subtotal), bold: false },
    { label: "NO TAX", val: "Rp0.00", bold: false },
    { label: "Shipping", val: "FREE jabodetabek", bold: true, small: true },
    {
      label: "Discount",
      val: discount > 0 ? `- ${formatRupiahExact(discount)}` : "",
      bold: false,
    },
    { label: "Total", val: formatRupiahDecimal(totalOrder), bold: false },
    {
      label: "Partial Payment",
      val: formatRupiahDecimal(partialPaid),
      bold: false,
    },
    {
      label: "Balance",
      val: formatRupiahDecimal(balanceDue),
      bold: true,
    },
  ];

  summaryRows.forEach((r) => {
    doc
      .fillColor("#000000")
      .font(r.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(8.2)
      .text(r.label, calcLabelX, calcY, { width: 80, align: "right" });

    doc
      .font(r.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(r.small ? 7.2 : 8.2)
      .text(r.val, calcValX, calcY, { width: calcValW, align: "right" });

    calcY += 15;
  });

  drawPaymentAndSignature(doc, bottomTableY + 35, docData);
}

module.exports = { renderInvoicePelunasan };
