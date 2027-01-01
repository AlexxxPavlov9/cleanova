'use strict';

const $ = selector => document.querySelector(selector);
const menu = $('.menu');
const calculator = $('#calculator');
const photo = $('#photo');
const minimum = Number(calculator.dataset.min);
const groups = [...calculator.querySelectorAll('[data-group]')];
const rows = [...calculator.querySelectorAll('.item')];
const items = rows.map(row => {
  const group = row.closest('[data-group]');
  return {
    id: row.dataset.id,
    group: group.dataset.group,
    name: group.querySelector('h3').textContent,
    width: row.closest('[data-width]')?.dataset.width,
    label: row.dataset.label,
    price: Number(row.dataset.price)
  };
});

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('header').classList.toggle('expanded', open);
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
$('header').addEventListener('focusout', event => {
  if (event.relatedTarget && !$('header').contains(event.relatedTarget)) setMenu(false);
});

const toTop = $('.to-top');
if ('IntersectionObserver' in window) {
  const headerObserver = new IntersectionObserver(([entry]) => {
    toTop.classList.toggle('visible', !entry.isIntersecting);
  });
  headerObserver.observe($('header'));
} else {
  toTop.classList.add('visible');
}

function openSheet(dialog) {
  dialog.showModal();
  dialog.querySelector('.scroll').scrollTop = 0;
}

document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
});

// The overview, individual service and full price list share the same counters.
function showWidths() {
  const width = $('.sizes input:checked')?.value;
  const all = calculator.classList.contains('full');
  for (const row of calculator.querySelectorAll('[data-width]')) {
    row.hidden = !all && row.dataset.width !== width;
  }
  $('[data-id="edges"]').hidden = !all && !width;
}

function showGroup(id = '') {
  const all = id === 'all';
  const active = groups.find(group => group.dataset.group === id);
  calculator.classList.toggle('full', all);
  $('#choices').hidden = Boolean(id);
  $('#services').hidden = !id;
  $('#back').hidden = !id;
  $('#more').hidden = !active;
  for (const group of groups) group.hidden = !all && group !== active;
  showWidths();
  const title = $('#estimate-title');
  title.textContent = all ? 'Весь прайс' : active?.querySelector('h3').textContent || 'Расчёт стоимости';
  const scroll = calculator.querySelector('.scroll');
  scroll.scrollTop = 0;
  if (calculator.open) {
    title.focus({preventScroll: true});
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      scroll.animate([{opacity: 0.4, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}],
        {duration: 180, easing: 'ease-out'});
    }
  }
}

$('.sizes').addEventListener('change', showWidths);
$('#back').addEventListener('click', () => showGroup());
$('#more').addEventListener('click', () => showGroup());
for (const choice of document.querySelectorAll('[data-show]')) {
  choice.addEventListener('click', () => showGroup(choice.dataset.show));
}

let quote;
const choices = [...document.querySelectorAll('[data-show]')].map(button => ({
  button, startingPrice: button.querySelector('b').textContent
}));

function update(quantities = new Map()) {
  quote = estimate(items, quantities, minimum);
  const {lines, counts, limits, subtotal, total} = quote;
  for (const row of rows) {
    const id = row.dataset.id;
    const count = counts.get(id) || 0;
    row.querySelector('output').value = count;
    row.querySelector('[data-delta="-1"]').disabled = !count;
    row.querySelector('[data-delta="1"]').disabled = count >= limits.get(id);
    row.classList.toggle('selected', count > 0);
  }
  for (const input of document.querySelectorAll('.sizes input')) {
    const selected = lines.some(line => line.width === input.value);
    input.parentElement.classList.toggle('selected', selected);
  }
  for (const {button, startingPrice} of choices) {
    const group = button.dataset.show;
    const cost = quote.subtotals.get(group);
    button.querySelector('b').textContent = cost ? cost + ' BYN' : startingPrice;
    button.querySelector('small').textContent = lines.filter(line => line.group === group)
      .map(line => line.label + ' × ' + line.quantity).join(', ');
  }
  $('#sum').textContent = 'Итого ≈ ' + total + ' BYN';
  $('#reset').disabled = !subtotal;
  $('#breakdown').textContent = total > subtotal
    ? `За чистку ${subtotal} BYN. Учтён минимум за выезд.`
    : subtotal ? 'Точную цену согласуем по фото.' : `Минимум за выезд — ${minimum} BYN.`;
}

calculator.addEventListener('click', event => {
  const control = event.target.closest('[data-delta]');
  if (!control) return;
  const id = control.closest('.item').dataset.id;
  const quantities = new Map(quote.counts);
  quantities.set(id, quantities.get(id) + Number(control.dataset.delta));
  update(quantities);
});
$('#reset').addEventListener('click', () => {
  update();
});
update();

document.querySelectorAll('[data-calc]').forEach(button => {
  button.addEventListener('click', () => {
    if ($('#call').open) $('#call').close();
    showGroup(button.dataset.calc);
    openSheet(calculator);
  });
});
document.querySelectorAll('[data-call]').forEach(button => {
  button.addEventListener('click', () => openSheet($('#call')));
});

document.querySelectorAll('[data-photo]').forEach(button => {
  button.addEventListener('click', () => {
    $('#message').value = draft(quote);
    $('#copied').textContent = '';
    $('#revise').hidden = !calculator.open && !quote.total;
    openSheet(photo);
    const message = $('#message');
    message.style.height = 'auto';
    message.style.height = (message.scrollHeight + 2) + 'px';
    message.scrollTop = 0;
  });
});
$('#revise').addEventListener('click', () => {
  photo.close();
  if (!calculator.open) {
    showGroup();
    openSheet(calculator);
  }
});

$('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('#message').value);
    $('#copied').textContent = 'Текст скопирован';
  } catch {
    $('#message').focus();
    $('#message').select();
    $('#copied').textContent = 'Текст выделен. Выберите «Скопировать» в меню устройства.';
  }
});

let installEvent;
if (location.protocol !== 'file:' && window.isSecureContext) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Нет офлайн-копии', error));
  }
  $('#local').hidden = true;
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installEvent = event;
  $('#prompt').hidden = false;
});
$('[data-install]').addEventListener('click', () => openSheet($('#install')));
$('#prompt').addEventListener('click', async () => {
  if (!installEvent) return;
  const prompt = installEvent;
  installEvent = null;
  $('#prompt').hidden = true;
  await prompt.prompt();
});
