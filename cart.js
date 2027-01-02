'use strict';

// Selections are previews until the visitor explicitly adds them to the basket.
function createCart(dialog) {
  const find = selector => dialog.querySelector(selector);
  const groups = [...dialog.querySelectorAll('[data-group]')];
  const items = [...dialog.querySelectorAll('[data-id]')].map(row => ({
    id: row.dataset.id, label: row.dataset.label, price: Number(row.dataset.price),
    group: row.closest('section').dataset.group
  }));
  const minimum = Number(dialog.dataset.min);
  const dryingPrice = Number(dialog.dataset.drying);
  const rates = {minimum, dryingPrice, giftAt: Number(dialog.dataset.gift)};
  const counts = new Map();
  const express = find('#express');
  const basket = document.querySelector('#basket');
  const title = find('h2');
  const template = document.querySelector('#line');
  const choices = [...dialog.querySelectorAll('[data-show]')];
  let group, quantity, view, previous;
  let quote = calculate(counts);

  function calculate(values) {
    return estimate(items, values, rates, express.checked && !express.disabled);
  }

  function pending() {
    const row = group.querySelector('input:checked')?.closest('label') || group.querySelector('label');
    const id = row.dataset.id;
    const values = new Map(counts);
    values.set(id, (counts.get(id) || 0) + quantity);
    return {id, values, price: Number(row.dataset.price)};
  }

  function show(id = '') {
    group = groups.find(section => section.dataset.group === id);
    view = id;
    const cart = id === 'cart';
    const sofas = id === 'sofas';
    find('#choices').hidden = cart || !!group;
    find('#services').hidden = !group;
    find('#cart-view').hidden = !cart;
    find('#back').hidden = !id;
    find('#add').hidden = !group;
    find('#summary').hidden = !cart;
    find('#review').hidden = cart || !!group || !quote.count;
    find('[data-photo]').className = group ? 'link' : 'btn primary';
    title.textContent = group?.getAttribute('aria-label') ||
      (cart ? 'Корзина' : sofas ? 'Диваны' : 'Что почистить?');
    for (const section of groups) section.hidden = section !== group;
    for (const button of choices) {
      button.hidden = sofas && !['sofa','corner'].includes(button.dataset.show);
    }
    if (group) {
      quantity = 1;
      const first = group.querySelector('input');
      if (first) first.checked = true;
      find('#quantity-label').textContent = 'Количество ' + group.dataset.unit;
      preview();
    } else {
      summary();
    }
    const scroll = find('.scroll');
    scroll.scrollTop = 0;
    if (dialog.open) {
      title.focus({preventScroll:true});
      if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        scroll.animate([{opacity:0.4, transform:'translateY(6px)'}, {opacity:1, transform:'none'}],
          {duration:180, easing:'ease-out'});
      }
    }
  }

  function preview() {
    const {id, price} = pending();
    const limit = 99 - (counts.get(id) || 0);
    quantity = Math.min(quantity, Math.max(1, limit));
    find('#services output').value = quantity;
    find('[data-step="-1"]').disabled = quantity <= 1;
    find('[data-step="1"]').disabled = quantity >= limit;
    find('#add span').textContent = limit ? 'В корзину · от ' + price * quantity + ' BYN' : 'Уже 99 в корзине';
    find('#add').disabled = !limit;
    find('#breakdown').textContent = quote.count
      ? 'Уже в корзине — ' + quote.count + ' шт. на сумму от ' + quote.total + ' BYN'
      : 'Минимальный заказ — ' + minimum + ' BYN';
  }

  function summary() {
    const {count, base, total, subtotal, gift} = quote;
    basket.hidden = !count;
    basket.querySelector('span').textContent = count;
    find('#review span').textContent = 'Корзина (' + count + ') · от ' + total + ' BYN';
    find('#sum').textContent = 'от ' + total + ' BYN';
    find('#breakdown').textContent = view !== 'cart' ? 'Минимальный заказ — ' + minimum + ' BYN'
      : base > subtotal ? 'Чистка от ' + subtotal + ' BYN. Учтён минимум ' + base + ' BYN.'
      : 'Цена зависит от размера и загрязнения.';
    express.checked = gift || !!quote.drying;
    express.disabled = gift;
    find('#fee').textContent = gift ? 'В подарок' : '+' + quote.fee + ' BYN';
  }

  function update() {
    quote = calculate(counts);
    summary();
    const lines = find('#lines');
    const focused = document.activeElement;
    const focusId = focused.closest('[data-line]')?.dataset.line;
    lines.replaceChildren();
    for (const {id, label, cost, quantity} of quote.lines) {
      const row = template.content.firstElementChild.cloneNode(true);
      row.dataset.line = id;
      row.querySelector('strong').textContent = label;
      row.querySelector('b').textContent = 'от ' + cost + ' BYN';
      const output = row.querySelector('output');
      output.value = quantity;
      output.setAttribute('aria-label', 'Количество — ' + label);
      for (const button of row.querySelectorAll('button')) {
        const delta = Number(button.dataset.delta);
        const action = delta === 1 ? 'Увеличить' : delta === -1 ? 'Уменьшить' : 'Убрать';
        button.setAttribute('aria-label', action + ' — ' + label);
        button.disabled = delta === -1 && quantity === 1 || delta === 1 && quantity === 99;
      }
      lines.append(row);
    }
    if (focusId) {
      const next = lines.querySelector(`[data-line="${focusId}"] [data-delta="${focused.dataset.delta}"]:enabled`);
      (next || find('#more')).focus({preventScroll:true});
    }
  }

  find('#choices').addEventListener('click', event => {
    const choice = event.target.closest('[data-show]');
    if (!choice) return;
    previous = view;
    show(choice.dataset.show);
  });
  find('#services').addEventListener('change', preview);
  find('#services').addEventListener('click', event => {
    const step = event.target.closest('[data-step]');
    if (step) {
      quantity += Number(step.dataset.step);
      preview();
    }
  });
  find('#add').addEventListener('click', () => {
    const {id, values} = pending();
    counts.set(id, values.get(id));
    update();
    show('cart');
  });
  find('#lines').addEventListener('click', event => {
    const control = event.target.closest('[data-delta]');
    if (!control) return;
    const id = control.closest('[data-line]').dataset.line;
    const delta = Number(control.dataset.delta);
    if (delta) counts.set(id, counts.get(id) + delta);
    else counts.delete(id);
    update();
    if (!quote.count) show();
  });
  express.addEventListener('change', update);
  find('#back').addEventListener('click', () => show(group ? previous : ''));
  find('#more').addEventListener('click', () => show());
  find('#review').addEventListener('click', () => show('cart'));
  return {
    open(id) {
      previous = '';
      show(id || (quote.count ? 'cart' : ''));
    },
    current() {
      return dialog.open && group ? calculate(pending().values) : quote;
    }
  };
}
