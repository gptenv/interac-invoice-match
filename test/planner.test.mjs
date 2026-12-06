import test from 'node:test';
import assert from 'node:assert/strict';
import { matchInvoices } from '../src/planner.mjs';
const invoice={invoice_id:'INV-204',amount:'125.00',date:'2026-11-30'};
test('matches a same amount deposit with invoice reference',()=>{const r=matchInvoices({invoices:[invoice],deposits:[{reference:'e-transfer INV-204',amount:'125.00',date:'2026-12-01'}]});assert.equal(r.summary.matched,1);assert.equal(r.matches[0].confidence,'high');});
test('does not reuse a deposit or guess among equal candidates',()=>{const r=matchInvoices({invoices:[invoice,{...invoice,invoice_id:'INV-205'}],deposits:[{reference:'',amount:'125.00',date:'2026-12-01'}]});assert.equal(r.summary.matched,0);assert.ok(r.unmatched_invoices.every(x=>x.reason==='ambiguous_deposit_candidates'));});
test('reports unmatched rows',()=>{const r=matchInvoices({invoices:[invoice],deposits:[]});assert.equal(r.summary.unmatched_invoices,1);});
test('amounts compare safely as cents',()=>{const r=matchInvoices({invoices:[{...invoice,amount:'125'}],deposits:[{reference:'INV-204',amount:'125.00',date:'2026-11-30'}]});assert.equal(r.summary.matched,1);});
