'use strict';

function estimate(items, quantities, {minimum, dryingPrice, giftAt}, express = false) {
  const lines = [];
  let subtotal = 0, count = 0;
  for (const item of items) {
    const value = quantities.get(item.id);
    if (!Number.isInteger(value) || value <= 0) continue;
    const quantity = Math.min(value, 99);
    const cost = item.price * quantity;
    lines.push({...item, quantity, cost});
    subtotal += cost;
    count += quantity;
  }
  const base = count ? Math.max(minimum, subtotal) : 0;
  // Taper the surcharge near the gift threshold so adding an item never lowers the total.
  const gift = subtotal >= giftAt;
  const fee = count ? Math.min(dryingPrice, Math.max(0, giftAt - base)) : 0;
  const drying = express ? fee : 0;
  return {lines, count, subtotal, base, gift, fee, drying, total: base + drying};
}

function draft({lines, subtotal, base, gift, drying, total}, address = '') {
  const text = ['Здравствуйте! Сколько стоит чистка и когда можно записаться?'];
  for (const {label, group, quantity, cost} of lines) {
    const side = group === 'mattress' ? ' (одна сторона)' : '';
    text.push(`${label}${side} × ${quantity} — от ${cost} BYN`);
  }
  if (gift || drying) text.push('Экспресс-сушка — ' + (gift ? 'в подарок' : drying + ' BYN'));
  if (total && (lines.length > 1 || drying || base > subtotal)) {
    const note = base > subtotal ? ' с учётом минимума' : '';
    text.push(`По расчёту на сайте — от ${total} BYN${note}.`);
  }
  if (address.trim()) text.push('Место выезда: ' + address.trim());
  return text.join('\n');
}

function telegramLink(chat, message) {
  return chat + '?text=' + encodeURIComponent(message);
}
