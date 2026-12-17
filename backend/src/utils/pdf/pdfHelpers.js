const fs = require("fs");
const path = require("path");

const formatRupiahExact = (num) => {
  return "Rp" + new Intl.NumberFormat("en-US").format(Math.round(Number(num) || 0));
};

const formatRupiahDecimal = (num) => {
  return (
    "Rp" +
    new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(num) || 0)
  );
};

const formatDateSlash = (dateStr) => {
  if (!dateStr) return "-";
  const dateOnly = typeof dateStr === "string" && dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
};

function parseSizeRows(docData) {
  const descText = docData.product_name || "-";
  const unitPrice = Number(docData.unit_price) || 0;
  const totalQty = Number(docData.quantity) || 1;
  const rawDesc = docData.product_description || "";

  const segments = rawDesc.split("•").map((s) => s.trim());
  const sizeSegment =
    segments.find((s) => /\([0-9]+\)/.test(s)) || segments[segments.length - 1] || "";

  const matches = [...sizeSegment.matchAll(/([A-Za-z0-9\s]+?)\s*\((\d+)\)/g)];

  if (matches.length > 0) {
    return matches.map((m) => {
      const sizeLabel = m[1].trim();
      const qty = parseInt(m[2], 10) || 0;
      return {
        size: sizeLabel,
        description: descText,
        qty,
        rate: unitPrice,
        total: qty * unitPrice,
      };
    });
  }

  return [
    {
      size: "All Size",
      description: descText,
      qty: totalQty,
      rate: unitPrice,
      total: Number(docData.subtotal) || totalQty * unitPrice,
    },
  ];
}

function drawCompanyBrandBlock(doc, leftX = 36, topY = 26) {
  const logoPath = path.join(__dirname, "../../assets/logo-dokumen.png");
  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, leftX + 2, topY, {
      fit: [46, 40],
      align: "center",
      valign: "center",
    });
  } else {
    doc
      .fillColor("#111111")
      .font("Helvetica-Bold")
      .fontSize(22)
      .text("Q", leftX + 12, topY + 6);
    doc.fontSize(8).text("QA'OS", leftX + 8, topY + 28);
  }

  const titleX = leftX + 56;
  const titleY = topY + 13;
  const companyName = "PT QAOS KREASI INDONESIA";

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(13.5)
    .text(companyName, titleX, titleY);

  const titleW = doc.widthOfString(companyName);
  doc
    .moveTo(titleX, titleY + 16)
    .lineTo(titleX + titleW, titleY + 16)
    .lineWidth(1.3)
    .strokeColor("#000000")
    .stroke();

  doc
    .fillColor("#111111")
    .font("Helvetica")
    .fontSize(7.8)
    .text("DESA PAGELARAN-CIOMAS, BOGOR INDONESIA, 16610", leftX + 4, topY + 46)
    .fontSize(8.2)
    .text("Phone", leftX + 4, topY + 59)
    .text(": 085159271090", leftX + 42, topY + 59)
    .text("Email", leftX + 4, topY + 72)
    .text(": qaoskreasiindonesia@gmail.com", leftX + 42, topY + 72)
    .text("Website :", leftX + 4, topY + 85)
    .fillColor("#1155CC")
    .text("https://www.instagram.com/qa.officialstore/", leftX + 4, topY + 97, {
      underline: true,
    });
}

function drawStampAndSignature(doc, docData = {}, boxX, boxW, areaTopY) {
  const stampW = 50;
  const stampH = 50;
  const ttdW = 132;
  const ttdH = 56;

  const ttdX = boxX + (boxW - ttdW) / 2;
  const stampX = boxX + (boxW - stampW) / 2;

  const stampPath = path.join(__dirname, "../../assets/stempel-dokumen.png");
  if (docData.include_stamp !== false && fs.existsSync(stampPath)) {
    doc.image(stampPath, stampX, areaTopY, {
      fit: [stampW, stampH],
      align: "center",
      valign: "center",
    });
  }

  const ttdPath = path.join(__dirname, "../../assets/ttd-dokumen.png");
  if (docData.include_signature !== false && fs.existsSync(ttdPath)) {
    doc.image(ttdPath, ttdX, areaTopY - 3, {
      fit: [ttdW, ttdH],
      align: "center",
      valign: "center",
    });
  }
}

// Header Lengkap untuk Quotation & Invoice
function drawExactHeader(doc, docData, config = {}) {
  const {
    docTitle = "INVOICE",
    numberLabel = "invoice#",
    termsText = "DP 50%",
  } = config;

  const leftX = 36;
  const rightBoxX = 365;
  const rightBoxW = 194;

  drawCompanyBrandBlock(doc, leftX, 26);

  doc
    .rect(rightBoxX, 34, rightBoxW, 22)
    .lineWidth(1.5)
    .fillAndStroke("#D9D9D9", "#000000");
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(12)
    .text(docTitle, rightBoxX, 40, { width: rightBoxW, align: "center" });

  const metaItems = [
    [numberLabel, docData.document_number || "-"],
    ["Account #", docData.order_code || "-"],
    ["Date", formatDateSlash(docData.issue_date)],
    ["Terms", termsText],
  ];

  let metaY = 61;
  metaItems.forEach(([lbl, val]) => {
    doc
      .fillColor("#000000")
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .text(lbl, rightBoxX, metaY, { width: 88, align: "right" });
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .text(val, rightBoxX + 96, metaY, { width: rightBoxW - 96 });
    metaY += 14;
  });

  doc
    .moveTo(leftX, 136)
    .lineTo(559, 136)
    .lineWidth(0.5)
    .strokeColor("#D1D5DB")
    .stroke();

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("To", leftX + 2, 141);

  doc
    .moveTo(leftX, 154)
    .lineTo(559, 154)
    .lineWidth(0.5)
    .strokeColor("#D1D5DB")
    .stroke();

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text(docData.contact_person || docData.customer_name || "-", leftX + 6, 158);
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .text(docData.phone || "-", leftX + 6, 171);
  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text(docData.customer_name || "-", leftX + 6, 184);
}

// Blok Rekening BCA & TTD/Stempel untuk Quotation & Invoice
function drawPaymentAndSignature(doc, startY, docData = {}) {
  const leftX = 36;
  const rightSignX = 410;
  const rightSignW = 150;

  doc
    .fillColor("#000000")
    .font("Helvetica")
    .fontSize(9)
    .text("Pembayaran ke rekening berikut :", leftX + 4, startY + 26);

  doc
    .font("Helvetica-Bold")
    .fontSize(8.8)
    .text(
      "REK NO. : 0954626713 (Muhamad Fahmi Fikri) BCA BANK",
      leftX + 4,
      startY + 41
    );

  const signY = startY + 90;
  doc
    .fillColor("#000000")
    .font("Helvetica")
    .fontSize(8.5)
    .text("Hormat Kami.", rightSignX, signY, {
      width: rightSignW,
      align: "center",
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("PT QAOS KREASI INDONESIA", rightSignX, signY + 12, {
      width: rightSignW,
      align: "center",
    });

  drawStampAndSignature(doc, docData, rightSignX, rightSignW, signY + 24);

  const nameY = signY + 82;
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(8.8)
    .text("MUHAMAD FAHMI FIKRI", rightSignX, nameY, {
      width: rightSignW,
      align: "center",
      underline: true,
    });

  doc
    .font("Helvetica")
    .fontSize(8)
    .text("Founder & Director", rightSignX, nameY + 13, {
      width: rightSignW,
      align: "center",
    });
}

module.exports = {
  formatRupiahExact,
  formatRupiahDecimal,
  formatDateSlash,
  parseSizeRows,
  drawCompanyBrandBlock,
  drawStampAndSignature,
  drawExactHeader,
  drawPaymentAndSignature,
};
