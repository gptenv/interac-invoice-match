import { createHash } from 'node:crypto';
import { matchInvoices } from './planner.mjs';
const amount = 50;
const currency = 'cad';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function checkout(input, origin, secret, fetchImpl = fetch) {
  if (!secret) throw new Error('Stripe Checkout is not configured.');
  const form = new URLSearchParams({ mode:'payment', success_url:`${origin}/stripe/success?session_id={CHECKOUT_SESSION_ID}`, cancel_url:`${origin}/`, 'line_items[0][price_data][currency]':currency, 'line_items[0][price_data][unit_amount]':String(amount), 'line_items[0][price_data][product_data][name]':'Interac invoice matching report', 'line_items[0][quantity]':'1', 'metadata[input_hash]':hash(input) });
  const response = await fetchImpl('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{authorization:`Bearer ${secret}`,'content-type':'application/x-www-form-urlencoded'},body:form});
  const data=await response.json(); if(!response.ok) throw new Error(data.error?.message ?? 'Stripe Checkout request failed.');
  return {checkout_url:data.url,session_id:data.id,currency,amount_cents:amount};
}
export async function paidResult(input, sessionId, secret, fetchImpl = fetch) {
  if(!secret) throw new Error('Stripe Checkout is not configured.');
  const response=await fetchImpl(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,{headers:{authorization:`Bearer ${secret}`}});
  const data=await response.json(); if(!response.ok) throw new Error(data.error?.message ?? 'Stripe session lookup failed.');
  if(data.payment_status!=='paid'||data.status!=='complete'||data.currency!==currency||data.amount_total!==amount||data.metadata?.input_hash!==hash(input)) throw new Error('Stripe payment is incomplete or does not match this report.');
  return matchInvoices(input);
}
