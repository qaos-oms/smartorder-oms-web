const PDFDocument = require("pdfkit");
const { renderQuotation } = require("./pdf/quotationTemplate");
const { renderInvoiceDp } = require("./pdf/invoiceDpTemplate");
const { renderInvoicePelunasan } = require("./pdf/invoicePelunasanTemplate");
const { renderSuratJalan } = require("./pdf/suratJalanTemplate");

function buildDocumentPdf(docRecord, res, options = {}) {
  const docData = {
    ...docRecord,
    include_signature: options.includeSignature ?? true,
    include_stamp: options.includeStamp ?? true,
  };

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 30, bottom: 30, left: 32, right: 32 },
  });

  const filename = `${docData.document_number || "DOKUMEN-QAOS"}.pdf`;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

  doc.on("error", (err) => {
    if (!res.destroyed) res.destroy(err);
  });
  doc.pipe(res);

  switch (docData.type) {
    case "quotation":
      renderQuotation(doc, docData);
      break;
    case "invoice_dp":
      renderInvoiceDp(doc, docData);
      break;
    case "invoice_pelunasan":
      renderInvoicePelunasan(doc, docData);
      break;
    case "surat_jalan":
      renderSuratJalan(doc, docData);
      break;
    default:
      renderQuotation(doc, docData);
      break;
  }

  doc.end();
}

module.exports = { buildDocumentPdf };
