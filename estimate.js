'use strict';

// One visit, one minimum. Each mattress can have its edges cleaned once.
function estimate(items, quantities, minimum) {
  const mattresses = items.reduce((sum, item) =>
    item.width ? sum + (quantities.get(item.id) || 0) : sum, 0);
  const lines = [];
  const counts = new Map();
  const limits = new Map();
  const subtotals = new Map();
  let subtotal = 0;

  for (const item of items) {
    const limit = item.id === 'edges' ? Math.min(mattresses, 99) : 99;
    const quantity = Math.max(0, Math.min(quantities.get(item.id) || 0, limit));
    limits.set(item.id, limit);
    counts.set(item.id, quantity);
    if (!quantity) continue;
    const cost = item.price * quantity;
    lines.push({...item, quantity, cost});
    subtotals.set(item.group, (subtotals.get(item.group) || 0) + cost);
    subtotal += cost;
  }
  return {lines, subtotals, counts, limits, subtotal, total: subtotal ? Math.max(minimum, subtotal) : 0};
}

function draft({lines, subtotal, total}) {
  const text = ['Здравствуйте, Александр! Подскажите стоимость чистки и ближайшее свободное время.'];
  for (const {name, label, quantity, cost} of lines) {
    text.push(`${name} — ${label} × ${quantity} (${cost} BYN)`);
  }
  if (total) {
    const note = total > subtotal ? ' с учётом минимума' : '';
    text.push(`По расчёту на сайте ≈ ${total} BYN${note}.`);
  }
  return [...text, 'Район: …', 'Размеры: …'].join('\n');
}
