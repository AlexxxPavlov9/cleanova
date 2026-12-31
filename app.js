'use strict';

const $ = selector => document.querySelector(selector);
const menu = $('.menu');
const calculator = $('#calculator');
const photo = $('#photo');
const minimum = Number(calculator.dataset.min);
const groups = [...calculator.querySelectorAll('[data-group]')];
const items = [...calculator.querySelectorAll('.item')];
const widths = [...calculator.querySelectorAll('.width')];
const edges = calculator.querySelector('[data-id="edges"]');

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

function openSheet(dialog) {
  $('dialog[open]')?.close();
  dialog.showModal();
  dialog.querySelector('.scroll').scrollTop = 0;
}

document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
});

const count = item => Number(item.querySelector('output').value);

function setCount(item, value, limit = 99) {
  item.querySelector('output').value = value;
  item.querySelector('[data-delta="-1"]').disabled = value <= 0;
  item.querySelector('[data-delta="1"]').disabled = value >= limit;
}

function quote() {
  const lines = [];
  let subtotal = 0;
  for (const item of items) {
    const n = count(item);
    if (!n) continue;
    const name = item.closest('[data-group]').querySelector('summary span').textContent;
    const cost = Number(item.dataset.price) * n;
    subtotal += cost;
    lines.push(name + ' — ' + item.dataset.label + ' × ' + n + ' (' + cost + ' BYN)');
  }
  return {lines, subtotal, total: subtotal ? Math.max(minimum, subtotal) : 0};
}

function update() {
  let mattresses = 0;
  for (const row of widths) {
    const selected = [...row.querySelectorAll('.item')].reduce((s, el) => s + count(el), 0);
    mattresses += selected;
    row.classList.toggle('selected', selected > 0);
  }
  const limit = Math.min(99, mattresses);
  setCount(edges, Math.min(count(edges), limit), limit);
  const {subtotal, total} = quote();
  for (const group of groups) {
    const quantity = [...group.querySelectorAll('.item')].reduce((s, el) => el === edges ? s : s + count(el), 0);
    group.querySelector('small').textContent = quantity ? quantity + ' шт.' : '';
  }
  $('#sum').textContent = 'Итого ≈ ' + total + ' BYN';
  $('#reset').disabled = !subtotal;
  $('#breakdown').textContent = total > subtotal
    ? 'За чистку ' + subtotal + ' BYN. Применён минимум за выезд.'
    : 'Окончательную цену согласуем до начала работ.';
}

calculator.addEventListener('click', event => {
  const control = event.target.closest('[data-delta]');
  if (!control) return;
  const item = control.closest('.item');
  setCount(item, count(item) + Number(control.dataset.delta));
  update();
});
$('#reset').addEventListener('click', () => {
  items.forEach(item => setCount(item, 0));
  update();
});
update();

document.querySelectorAll('[data-calc]').forEach(button => {
  button.addEventListener('click', () => {
    const selected = button.dataset.calc || 'sofa';
    for (const group of groups) group.open = selected === 'all' || group.dataset.group === selected;
    openSheet(calculator);
    const section = groups.find(group => group.open);
    if (section !== groups[0]) section.scrollIntoView({block: 'start', behavior: 'instant'});
  });
});
document.querySelectorAll('[data-call]').forEach(button => {
  button.addEventListener('click', () => openSheet($('#call')));
});

document.querySelectorAll('[data-photo]').forEach(button => {
  button.addEventListener('click', () => {
    const {lines, total} = quote();
    const intro = 'Здравствуйте, Александр! Подскажите стоимость чистки и ближайшее свободное время.';
    const list = total ? [...lines, 'По расчёту на сайте ≈ ' + total + ' BYN.'] : [];
    $('#message').value = [intro, ...list, 'Район: …', 'Размеры: …'].join('\n');
    $('#copied').textContent = '';
    openSheet(photo);
  });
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
