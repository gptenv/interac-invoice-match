const norm = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const cents = value => {
  const text = String(value ?? '').trim().replace(/[,$\s]/g, '');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const negative = text.startsWith('-');
  const [whole, decimal = ''] = text.replace('-', '').split('.');
  return (BigInt(whole) * 100n + BigInt((decimal + '00').slice(0, 2))) * (negative ? -1n : 1n);
};

export function matchInvoices({ invoices, deposits, date_window_days = 5 }) {
  const used = new Set();
  const matches = [];
  const unmatchedInvoices = [];
  for (const [invoiceIndex, invoice] of invoices.entries()) {
    const amount = cents(invoice.amount);
    if (amount === null) throw new Error(`Invoice ${invoice.invoice_id} has an invalid amount.`);
    const id = norm(invoice.invoice_id);
    const candidates = deposits.map((deposit, index) => ({ deposit, index, depositAmount: cents(deposit.amount) }))
      .filter(({ deposit, index, depositAmount }) => !used.has(index) && depositAmount !== null && depositAmount === amount)
      .map(candidate => {
        const reference = norm(candidate.deposit.reference);
        const invoiceDate = Date.parse(invoice.date);
        const depositDate = Date.parse(candidate.deposit.date);
        const days = Number.isFinite(invoiceDate) && Number.isFinite(depositDate) ? Math.abs(invoiceDate - depositDate) / 86400000 : Infinity;
        const ref = id && reference && (reference.includes(id) || id.includes(reference));
        return { ...candidate, days, ref, score: (ref ? 100 : 0) + (days <= date_window_days ? 10 : 0) };
      })
      .filter(candidate => candidate.ref || candidate.days <= date_window_days)
      .sort((a, b) => b.score - a.score || a.days - b.days);
    const sharedUnreferenced = candidates.length && !candidates[0].ref && invoices.some((other, otherIndex) => otherIndex !== invoiceIndex && cents(other.amount) === amount && Number.isFinite(Date.parse(other.date)) && candidates[0].days <= date_window_days);
    if (candidates.length && !sharedUnreferenced && (!candidates[1] || candidates[0].score > candidates[1].score)) {
      const selected = candidates[0];
      used.add(selected.index);
      matches.push({ invoice_id: invoice.invoice_id, deposit_reference: selected.deposit.reference, amount: String(invoice.amount), confidence: selected.ref ? 'high' : 'medium', reasons: [selected.ref ? 'reference_contains_invoice_id' : null, selected.days <= date_window_days ? 'date_within_window' : null].filter(Boolean) });
    } else {
      unmatchedInvoices.push({ invoice_id: invoice.invoice_id, amount: String(invoice.amount), reason: candidates.length || sharedUnreferenced ? 'ambiguous_deposit_candidates' : 'no_candidate' });
    }
  }
  const unmatchedDeposits = deposits.map((deposit, index) => ({ deposit, index })).filter(item => !used.has(item.index)).map(({ deposit }) => ({ reference: deposit.reference, amount: String(deposit.amount) }));
  return { summary: { invoices: invoices.length, deposits: deposits.length, matched: matches.length, unmatched_invoices: unmatchedInvoices.length, unmatched_deposits: unmatchedDeposits.length }, matches, unmatched_invoices: unmatchedInvoices, unmatched_deposits: unmatchedDeposits, limitations: ['Matching suggestions use supplied amounts, references, and dates; review every result before changing accounting records.', 'This service does not connect to a bank or verify an Interac transfer.'] };
}
