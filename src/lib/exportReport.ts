/**
 * PDF and Excel export for reports. Libraries are dynamically imported
 * so they only load in the browser when actually used.
 */
import { format } from "date-fns";
import type { Sale, Expense, PayrollEntry } from "./types";

export interface ReportExportData {
  periodLabel: string;
  currency: string;
  summary: { metric: string; value: string }[];
  sales: Sale[];
  expenses: Expense[];
  payroll: PayrollEntry[];
  categoryName: (id: string | null) => string;
}

export async function exportReportPdf(data: ReportExportData) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF();
  const blue: [number, number, number] = [37, 99, 235];

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text("Financial Report", 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`${data.periodLabel} — generated ${format(new Date(), "d MMM yyyy")}`, 14, 25);

  autoTable(doc, {
    startY: 32,
    head: [["Metric", "Value"]],
    body: data.summary.map((r) => [r.metric, r.value]),
    headStyles: { fillColor: blue },
    styles: { fontSize: 9 },
  });

  if (data.sales.length) {
    autoTable(doc, {
      head: [["Date", "Client", "Amount", "Commission", "Status"]],
      body: data.sales.map((s) => [
        s.date,
        s.client_name,
        s.amount.toFixed(2),
        s.commission_earned.toFixed(2),
        s.status,
      ]),
      headStyles: { fillColor: blue },
      styles: { fontSize: 8 },
    });
  }

  if (data.expenses.length) {
    autoTable(doc, {
      head: [["Date", "Category", "Description", "Amount"]],
      body: data.expenses.map((e) => [e.date, data.categoryName(e.category_id), e.description, e.amount.toFixed(2)]),
      headStyles: { fillColor: blue },
      styles: { fontSize: 8 },
    });
  }

  if (data.payroll.length) {
    autoTable(doc, {
      head: [["Date", "Hours", "Gross", "Tax", "Super", "Net"]],
      body: data.payroll.map((p) => [
        p.date,
        p.hours_worked.toFixed(1),
        p.gross_pay.toFixed(2),
        p.tax_withheld.toFixed(2),
        p.super_amount.toFixed(2),
        p.net_pay.toFixed(2),
      ]),
      headStyles: { fillColor: blue },
      styles: { fontSize: 8 },
    });
  }

  doc.save(`report-${format(new Date(), "yyyy-MM-dd")}.pdf`);
}

export async function exportReportXlsx(data: ReportExportData) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  const summary = XLSX.utils.json_to_sheet(data.summary.map((r) => ({ Metric: r.metric, Value: r.value })));
  XLSX.utils.book_append_sheet(wb, summary, "Summary");

  if (data.sales.length) {
    const sales = XLSX.utils.json_to_sheet(
      data.sales.map((s) => ({
        Date: s.date,
        Client: s.client_name,
        Company: s.company ?? "",
        Amount: s.amount,
        "Commission %": s.commission_pct,
        Commission: s.commission_earned,
        Product: s.product ?? "",
        Source: s.lead_source ?? "",
        Status: s.status,
      }))
    );
    XLSX.utils.book_append_sheet(wb, sales, "Sales");
  }

  if (data.expenses.length) {
    const expenses = XLSX.utils.json_to_sheet(
      data.expenses.map((e) => ({
        Date: e.date,
        Category: data.categoryName(e.category_id),
        Description: e.description,
        Amount: e.amount,
        Method: e.payment_method ?? "",
        Recurring: e.is_recurring ? "Yes" : "No",
      }))
    );
    XLSX.utils.book_append_sheet(wb, expenses, "Expenses");
  }

  if (data.payroll.length) {
    const payroll = XLSX.utils.json_to_sheet(
      data.payroll.map((p) => ({
        Date: p.date,
        Hours: p.hours_worked,
        Gross: p.gross_pay,
        Tax: p.tax_withheld,
        Super: p.super_amount,
        Net: p.net_pay,
      }))
    );
    XLSX.utils.book_append_sheet(wb, payroll, "Payroll");
  }

  XLSX.writeFile(wb, `report-${format(new Date(), "yyyy-MM-dd")}.xlsx`);
}
