import type { Invoice, Receipt, Totals } from "./types";

export function money(value: number) {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR"
  }).format(Number(value || 0));
}

export function calculateTotals(receipts: Receipt[], invoices: Invoice[]): Totals {
  const revenue = invoices.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const outputVat = invoices.reduce(
    (sum, item) => sum + Number(item.amount || 0) * (Number(item.vat_rate || 0) / 100),
    0
  );
  const costs = receipts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const inputVat = receipts.reduce((sum, item) => sum + Number(item.vat || 0), 0);
  const profitBeforeTax = revenue - (costs - inputVat);
  const vatDue = outputVat - inputVat;
  const ibReserve = Math.max(profitBeforeTax * 0.3, 0);
  const profitAfterTax = profitBeforeTax - ibReserve;
  const taxPot = Math.max(vatDue, 0) + ibReserve;

  return {
    revenue,
    outputVat,
    costs,
    inputVat,
    profitBeforeTax,
    profitAfterTax,
    profit: profitAfterTax,
    vatDue,
    ibReserve,
    taxPot
  };
}
