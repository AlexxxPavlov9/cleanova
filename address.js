'use strict';

const normalizeAddress = value => value.toLowerCase().replaceAll('ё', 'е').replaceAll('ў', 'у')
  .replace(/[.,\s-]+/g, ' ').trim();
const streetWords = /^(?:г|витебск|віцебск|ул|улица|вул|вуліца|пр|п|т|просп|проспект|праспект|кт|пер|переулок|завулак|бульвар|бул|б|р|пл|площадь|проезд|праезд|прд)$/;
const streetKey = name => normalizeAddress(name).split(' ').filter(word => !streetWords.test(word)).join(' ');
const types = new Map([
  ['пер','переулок'], ['переулок','переулок'], ['завулак','переулок'],
  ['проезд','проезд'], ['праезд','проезд'], ['прд','проезд'],
  ['ул','улица'], ['улица','улица'], ['вул','улица'], ['вуліца','улица'],
  ['просп','проспект'], ['проспект','проспект'], ['праспект','проспект']
]);

function buildingKey(value) {
  const latin = {A:'А', B:'В', C:'С', E:'Е', H:'Н', K:'К', M:'М', O:'О', P:'Р', T:'Т', X:'Х'};
  return value.toUpperCase().replace(/КОРПУС|КОРП/g, 'К').replace(/[.\s]/g, '')
    .replace(/[A-Z]/g, ch => latin[ch] || ch);
}

// Compile once, on first input. Never send keystrokes to a geocoder.
function streetSearch(rows) {
  const exact = new Map();
  const index = rows.map(([name, be, numbers]) => {
    const entry = {name, numbers, keys: [streetKey(name), streetKey(be)], full: normalizeAddress(name + ' ' + be)};
    for (const alias of [be, name]) {
      if (alias) exact.set(normalizeAddress(alias), entry);
    }
    return entry;
  });
  function rank(entry, query, parts) {
    if (entry.keys.includes(query)) return 0;
    if (entry.keys.some(key => key.startsWith(query))) return 1;
    if (parts.every(part => entry.full.includes(' ' + part))) return 2;
    return parts.every(part => entry.full.includes(part)) ? 3 : 4;
  }
  function streetsFor(street) {
    const normalized = normalizeAddress(street);
    const found = exact.get(normalized);
    if (found) return [{entry:found, score:0}];
    const query = streetKey(street);
    if (query.length < 2) return [];
    const parts = query.split(' ');
    const type = types.get(normalized.split(' ').find(word => types.has(word)))
      || (/пр-(?:т|кт)/i.test(street) ? 'проспект' : '');
    const matches = [];
    for (const entry of index) {
      if (type && !entry.name.includes(type)) continue;
      const score = rank(entry, query, parts);
      if (score < 4) matches.push({entry, score});
    }
    return matches.sort((a,b) => a.score - b.score || a.entry.keys[0].length - b.entry.keys[0].length
      || b.entry.numbers.length - a.entry.numbers.length);
  }
  return value => {
    const input = value.trim()
      .replace(/,\s*(?:г\.?\s*)?(?:витебск|віцебск)$/i, '')
      .replace(/(\d[а-яёіa-z]?),\s*(?=(?:корпус|корп\.?|[кk]\.?)\s*\d)/i, '$1 ');
    const match = input.match(/[\s,]+(?:д(?:ом)?[.\s]*)?№?\s*(\d+[а-яёіa-z]?(?:\s*(?:корпус|корп\.?|[кk]\.?|\/)\s*\d*[а-яіa-z]?)?)$/i);
    const street = match ? input.slice(0, match.index) : input.replace(/[,\s]+$/, '');
    const matches = streetsFor(street);
    // A number after a street type can start a name, e.g. «ул. 33-й Армии».
    if (match && !streetKey(street)) return streetsFor(input).slice(0, 6).map(m => m.entry.name);
    if (!match && !input.endsWith(',')) return matches.slice(0, 6).map(m => m.entry.name);
    const number = buildingKey(match?.[1] || '');
    const exactNumbers = [], prefixes = [];
    for (const {entry, score} of matches) {
      if (score > matches[0].score) break;
      for (const house of entry.numbers.split(',')) {
        if (!house) continue;
        const key = house.replaceAll(' ', '').toUpperCase();
        if (!key.startsWith(number)) continue;
        const results = key === number ? exactNumbers : prefixes;
        if (results.length < 6) results.push(entry.name + ', ' + house);
      }
    }
    return exactNumbers.concat(prefixes).slice(0, 6);
  };
}

function enableAddress(input, list, clear, hint) {
  let search, selected = -1;
  function hide() {
    list.hidden = true;
    selected = -1;
    hint.textContent = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function suggest() {
    hide();
    const text = input.value.trim();
    clear.hidden = !text;
    if (text.length < 2 || typeof streets === 'undefined') return;
    search ??= streetSearch(streets);
    const options = search(text);
    list.replaceChildren();
    if (!options.length) {
      hint.textContent = 'Можно оставить свой вариант.';
      return;
    }
    for (const label of options) {
      const option = document.createElement('div');
      option.id = 'suggestion-' + list.childElementCount;
      option.setAttribute('role', 'option');
      option.textContent = label;
      list.append(option);
    }
    list.hidden = false;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
  }
  function choose(option) {
    const place = option.textContent;
    input.value = place.includes(',') ? place : place + ', ';
    input.dispatchEvent(new Event('input'));
    if (place.includes(',')) {
      hide();
      input.blur();
    } else {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
  window.addEventListener('load', () => {
    if (document.activeElement === input) suggest();
  }, {once:true});
  input.addEventListener('input', suggest);
  input.addEventListener('focus', suggest);
  input.addEventListener('blur', hide);
  clear.addEventListener('mousedown', event => event.preventDefault());
  clear.addEventListener('click', () => {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  });
  list.addEventListener('mousedown', event => event.preventDefault());
  list.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (option) choose(option);
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const {key} = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (list.hidden) suggest();
      if (list.hidden) return;
      event.preventDefault();
      const n = list.childElementCount;
      selected = key === 'ArrowDown' ? (selected + 1) % n : selected <= 0 ? n - 1 : selected - 1;
      const active = list.children[selected];
      for (const item of list.children) item.setAttribute('aria-selected', String(item === active));
      input.setAttribute('aria-activedescendant', active.id);
      list.scrollTop = active.offsetTop - active.offsetHeight;
    } else if (key === 'Enter') {
      event.preventDefault();
      if (selected >= 0) choose(list.children[selected]);
      else input.blur();
    } else if (key === 'Escape' && !list.hidden) {
      event.preventDefault();
      hide();
    }
  });
}
