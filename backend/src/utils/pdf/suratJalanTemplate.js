const {
  formatDateSlash,
  parseSizeRows,
  drawCompanyBrandBlock,
  drawStampAndSignature,
} = require("./pdfHelpers");

function renderSuratJalan(doc, docData) {
  const leftX = 32;
  const pageRightX = 562;
  const bannerX = 335;
  const bannerW = pageRightX - bannerX;
  const blackLineEndX = 468;

  // 1. KIRI ATAS: Logo + PT QAOS KREASI INDONESIA + Kontak (dari pdfHelpers.js)
  drawCompanyBrandBlock(doc, leftX, 24);

  // 2. KANAN ATAS: Kotak SURAT JALAN + Metadata
  doc
    .rect(bannerX, 26, bannerW, 22)
    .lineWidth(1.5)
    .fillAndStroke("#D9D9D9", "#000000");

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(12.5)
    .text("SURAT JALAN", bannerX, 31, { width: bannerW, align: "center" });

  const labelRightX = bannerX + 86;
  const valStartX = labelRightX + 8;
  const valWidth = pageRightX - valStartX;
  let metaY = 56;

  const headerFields = [
    ["Transaction Num. #", docData.document_number || docData.order_code || "-"],
    ["Date #", formatDateSlash(docData.issue_date)],
    ["Customer #", docData.customer_name || "-"],
  ];

  headerFields.forEach(([label, value]) => {
    doc
      .fillColor("#000000")
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .text(label, bannerX - 10, metaY, {
        width: labelRightX - (bannerX - 10),
        align: "right",
      });

    doc
      .font("Helvetica")
      .fontSize(8.5)
      .text(value, valStartX, metaY, { width: valWidth });

    metaY += 14;
  });

  // Baris Alamat #
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("Alamat #", bannerX - 10, metaY, {
      width: labelRightX - (bannerX - 10),
      align: "right",
    });

  const addressText = docData.address || "-";
  doc
    .font("Helvetica")
    .fontSize(8.3)
    .text(addressText, valStartX, metaY, {
      width: valWidth,
      lineGap: 2,
    });

  const addrHeight = doc.heightOfString(addressText, {
    width: valWidth,
    lineGap: 2,
  });

  // 3. TABEL 4 KOLOM: SIZE | Description | Qty | Satuan
  const tableTop = Math.max(metaY + addrHeight + 22, 168);

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("SIZE", leftX + 2, tableTop)
    .text("Description", leftX + 75, tableTop)
    .text("Qty", leftX + 350, tableTop, { width: 32, align: "right" })
    .text("Satuan", leftX + 390, tableTop, { width: 50, align: "left" });

  doc
    .moveTo(leftX, tableTop + 14)
    .lineTo(blackLineEndX, tableTop + 14)
    .lineWidth(0.9)
    .strokeColor("#000000")
    .stroke();

  doc.rect(leftX, tableTop + 18, pageRightX - leftX, 12).fill("#D9D9D9");

  const rows = parseSizeRows(docData);
  let rowY = tableTop + 34;
  let totalQty = 0;

  rows.forEach((item) => {
    const qtyNum = Number(item.qty) || 0;
    totalQty += qtyNum;

    doc
      .fillColor("#000000")
      .font("Helvetica")
      .fontSize(8.8)
      .text(item.size, leftX + 2, rowY, { width: 68 })
      .text(item.description, leftX + 75, rowY, { width: 270 })
      .text(String(qtyNum), leftX + 350, rowY, { width: 32, align: "right" })
      .text("Pcs", leftX + 390, rowY, { width: 50, align: "left" });

    doc
      .moveTo(leftX, rowY + 13)
      .lineTo(pageRightX, rowY + 13)
      .lineWidth(0.25)
      .strokeColor("#E5E7EB")
      .stroke();

    rowY += 16;
  });

  // 4. GARIS PENUTUP TABEL & TOTAL QTY
  const bottomLineY = Math.max(rowY + 60, 355);
  doc
    .moveTo(leftX, bottomLineY)
    .lineTo(blackLineEndX, bottomLineY)
    .lineWidth(0.9)
    .strokeColor("#000000")
    .stroke();

  doc
    .fillColor("#000000")
    .font("Helvetica")
    .fontSize(8.8)
    .text("Total", leftX + 310, bottomLineY + 3, { width: 34, align: "right" })
    .text(String(totalQty), leftX + 350, bottomLineY + 3, {
      width: 32,
      align: "right",
    });

  // 5. TANDA TANGAN & STEMPEL: PENGIRIM DI KIRI, PENERIMA DI KANAN
  const signTopY = bottomLineY + 42;
  const senderX = leftX + 35;
  const senderW = 165;
  const nameY = signTopY + 64;

  doc
    .fillColor("#000000")
    .font("Helvetica")
    .fontSize(9)
    .text("Pengirim", senderX, signTopY, { width: senderW, align: "center" });

  // Stempel & TTD dari pdfHelpers.js
  drawStampAndSignature(doc, docData, senderX, senderW, signTopY + 11);

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(8.8)
    .text("MUHAMAD FAHMI FIKRI", senderX, nameY, {
      width: senderW,
      align: "center",
      underline: true,
    })
    .font("Helvetica")
    .fontSize(8.2)
    .text("PT QAOS KREASI INDONESIA", senderX, nameY + 14, {
      width: senderW,
      align: "center",
    });

  const receiverX = 365;
  const receiverW = 175;
  doc
    .fillColor("#000000")
    .font("Helvetica")
    .fontSize(9)
    .text("Penerima", receiverX, signTopY, { width: receiverW, align: "center" })
    .font("Helvetica")
    .fontSize(8.8)
    .text("(.......................................)", receiverX, nameY, {
      width: receiverW,
      align: "center",
    });
}

module.exports = { renderSuratJalan };