'use strict';

const $ = selector => document.querySelector(selector);
const menu = $('.menu');
const calculator = $('#calculator');
const photo = $('#photo');
const cart = createCart(calculator);
const navigation = $('#navigation');
const toggles = [...navigation.querySelectorAll('[aria-controls]')];

function submenu(current) {
  for (const button of toggles) {
    const open = button === current;
    button.setAttribute('aria-expanded', String(open));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
  }
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('header').classList.toggle('expanded', open);
  if (!open) submenu();
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (menu.contains(event.target)) return;
  const button = event.target.closest('.nav-group > button');
  if (button) {
    submenu(button.getAttribute('aria-expanded') === 'true' ? null : button);
    return;
  }
  if (event.target.closest('a[href="#drying"]')) $('#drying').open = true;
  setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || $('dialog[open]')) return;
  const active = toggles.find(button => button.getAttribute('aria-expanded') === 'true');
  if (active) {
    submenu();
    active.focus();
  } else if (menu.getAttribute('aria-expanded') === 'true') {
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

document.querySelectorAll('[data-calc]').forEach(button => {
  button.addEventListener('click', () => {
    if ($('#call').open) $('#call').close();
    if (navigation.contains(button)) {
      const parent = button.closest('.nav-group').querySelector('[aria-controls]');
      (menu.offsetWidth ? menu : parent).focus();
    }
    cart.open(button.dataset.calc);
    openSheet(calculator);
  });
});
document.querySelectorAll('[data-call]').forEach(button => {
  button.addEventListener('click', () => openSheet($('#call')));
});

const address = $('#address');
const message = $('#message');
const send = $('#send');
enableAddress(address, $('#suggestions'), $('#clear'), $('#hint'));

// Keep the input and its list in the visible part of a phone above the keyboard.
function fitKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport || !photo.open) return;
  const keyboard = viewport.scale === 1 && innerHeight - viewport.height > 110;
  photo.classList.toggle('keyboard', keyboard);
  if (!keyboard) return;
  photo.style.setProperty('--viewport-top', viewport.offsetTop + 'px');
  photo.style.setProperty('--viewport-height', viewport.height + 'px');
  if (document.activeElement === address) photo.querySelector('.scroll').scrollTop = 0;
}
window.visualViewport?.addEventListener('resize', fitKeyboard);
window.visualViewport?.addEventListener('scroll', fitKeyboard);
photo.addEventListener('close', () => photo.classList.remove('keyboard'));

function refreshDraft() {
  message.value = draft(cart.current(), address.value.replace(/,\s*$/, ''));
  sizeMessage();
  $('#copied').textContent = '';
}

function sizeMessage() {
  if (!photo.open) return;
  message.style.height = 'auto';
  message.style.height = (message.scrollHeight + 2) + 'px';
}
window.addEventListener('resize', sizeMessage);

address.addEventListener('input', refreshDraft);
document.querySelectorAll('[data-photo]').forEach(button => {
  button.addEventListener('click', () => {
    $('#revise').hidden = !calculator.open && !cart.current().total;
    openSheet(photo);
    fitKeyboard();
    refreshDraft();
  });
});
if (send) {
  // Add the draft only on activation so browsers cannot prefetch an address.
  const chat = send.href;
  send.addEventListener('click', () => {
    send.href = telegramLink(chat, message.value);
    setTimeout(() => { send.href = chat; }, 0);
  });
}
$('#revise').addEventListener('click', () => {
  photo.close();
  if (!calculator.open) {
    cart.open();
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
if (['http:', 'https:'].includes(location.protocol) && window.isSecureContext) {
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
