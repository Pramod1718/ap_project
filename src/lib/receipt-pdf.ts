type ReceiptBill = {
  bill_number: number;
  subtotal: number | string;
  gst_total: number | string;
  total_amount: number | string;
  status: string;
  created_at: string;
};

type ReceiptItem = {
  product_name: string;
  quantity: number;
  unit_price: number | string;
  gst_rate: number | string;
  gst_amount: number | string;
  line_total: number | string;
};

type ReceiptPayment = {
  status: string;
  payment_method: string;
  payment_channel: string;
  paid_at: string | null;
} | null;

const money = (value: number | string) => \`Rs. \${Number(value).toFixed(2)}\`;

const safeText = (value: string) =>
  value.normalize("NFKD")
    .replace(/[^ -~]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

function buildPage(lines: string[]) {
  const commands = ["BT", "/F1 10 Tf", "48 790 Td", "14 TL"];
  lines.forEach((line, index) => {
    if (index > 0) commands.push("T*");
    commands.push(\`(\${safeText(line)}) Tj\`);
  });
  commands.push("ET");
  return commands.join("\n");
}

export function downloadReceiptPdf(
  bill: ReceiptBill,
  items: ReceiptItem[],
  payment: ReceiptPayment,
) {
  const paid = payment?.status === "success" && payment.payment_channel === "counter";
  const lines = [
    "POCKETMART",
    "SCAN. SELECT. COLLECT.",
    "CASH RECEIPT",
    "-----------------------------------------------",
    \`Bill number: #\${bill.bill_number}\`,
    \`Date: \${new Date(bill.created_at).toLocaleString("en-IN")}\`,
    "Customer: PocketMart customer",
    "-----------------------------------------------",
    "ITEMS",
    ...items.map((item) =>
      \`\${item.product_name} x \${item.quantity}  \${money(item.line_total)}\`
    ),
    "-----------------------------------------------",
    \`Subtotal: \${money(bill.subtotal)}\`,
    \`GST: \${money(bill.gst_total)}\`,
    \`TOTAL: \${money(bill.total_amount)}\`,
    "-----------------------------------------------",
    \`Payment: \${paid ? (payment?.payment_method === "upi" ? "UPI at counter" : "Cash at counter") : "Pending at counter"}\`,
    \`Status: \${paid ? "PAID" : bill.status.toUpperCase()}\`,
    ...(paid && payment?.paid_at ? [\`Paid at: \${new Date(payment.paid_at).toLocaleString("en-IN")}\`] : []),
    "",
    "Thank you for shopping with PocketMart.",
    "Please retain this receipt for your records.",
  ];

  const pageLines: string[][] = [];
  for (let index = 0; index < lines.length; index += 48) {
    pageLines.push(lines.slice(index, index + 48));
  }

  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    \`<< /Type /Pages /Kids [\${pageLines.map((_, index) => \`\${4 + index * 2} 0 R\`).join(" ")}] /Count \${pageLines.length} >>\`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
  ];

  pageLines.forEach((page, index) => {
    const pageId = 4 + index * 2;
    const contentId = pageId + 1;
    const stream = buildPage(page);
    objects.push(\`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents \${contentId} 0 R >>\`);
    objects.push(\`<< /Length \${new TextEncoder().encode(stream).length} >>\nstream\n\${stream}\nendstream\`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += \`\${index + 1} 0 obj\n\${object}\nendobj\n\`;
  });
  const xrefOffset = new TextEncoder().encode(pdf).length;
  pdf += \`xref\n0 \${objects.length + 1}\n0000000000 65535 f \n\`;
  offsets.slice(1).forEach((offset) => {
    pdf += \`\${String(offset).padStart(10, "0")} 00000 n \n\`;
  });
  pdf += \`trailer\n<< /Size \${objects.length + 1} /Root 1 0 R >>\nstartxref\n\${xrefOffset}\n%%EOF\`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = \`PocketMart-Receipt-\${bill.bill_number}.pdf\`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
