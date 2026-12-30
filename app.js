import { catalog, categories, fitsOccasion } from './catalog.js';
import { canvas, garmentFrame, isIllustrated, paint } from './artwork.js';

const byId = id => document.getElementById(id);
const track = byId('rack');
const previous = byId('previous');
const next = byId('next');
const dialog = byId('photo-dialog');
const photo = byId('photo');
const laundry = byId('laundry');
const keepGarment = byId('keep-garment');
const woreThis = byId('wore-this');
const feelMotion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const angles = [...byId('angles').querySelectorAll('button')];
let current = catalog.findIndex(item => item.key === 'jwa-polo-white-green');
let angle = 'front';
let width = track.clientWidth;
let drag;
let presentation = 0;
let ignoreClickBefore = 0;

const storageKey = 'wardrobe.rotation.v1';
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Ho_Chi_Minh', year:'numeric', month:'2-digit', day:'2-digit', weekday:'short',
});

function wardrobeDay() {
  const parts = Object.fromEntries(dayFormat.formatToParts(new Date()).map(({type, value}) => [type, value]));
  return {
    date:[parts.year, parts.month, parts.day].join('-'),
    occasion:['Sat', 'Sun'].includes(parts.weekday) ? 'Weekend' : 'Work',
  };
}

function readRotation() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

const saved = readRotation();
const dirty = Object.fromEntries(catalog.flatMap(item => {
  const count = saved.laundry?.[item.key];
  return Number.isInteger(count) && count > 0 && count <= (item.quantity ?? 1) ? [[item.key, count]] : [];
}));
let recent = Array.isArray(saved.recent) ? saved.recent.slice(0, 32) : [];
const firstDay = wardrobeDay();
const storedLook = saved.today?.date === firstDay.date ? saved.today : null;
let date = firstDay.date;
let occasion = ['Work', 'Weekend'].includes(storedLook?.occasion) ? storedLook.occasion : firstDay.occasion;
let keep = {};
let shownOutfit;
let outfitWorn = false;
let pendingOutfit;

function saveRotation() {
  try {
    const today = {date, occasion, keep, outfit:shownOutfit, worn:outfitWorn};
    localStorage.setItem(storageKey, JSON.stringify({laundry:dirty, recent, today}));
  } catch {
    // The current session can still rotate when browser storage is unavailable.
  }
}

const quantity = item => item.quantity ?? 1;
const isClean = item => (dirty[item.key] ?? 0) < quantity(item);
const canKeep = item => isClean(item) && fitsOccasion(item, occasion);
const unavailable = () => catalog.filter(item => !isClean(item)).map(item => item.key);

function eligiblePins(pins) {
  return Object.fromEntries(catalog.filter(item => pins?.[item.slot] === item.key && canKeep(item))
    .map(item => [item.slot, item.key]));
}

function syncPins() {
  const selected = catalog[current];
  keepGarment.disabled = !canKeep(selected);
  keepGarment.setAttribute('aria-pressed', String(keep[selected.slot] === selected.key));
  keepGarment.setAttribute('aria-label', 'Keep ' + selected.name + ' when shuffling');
  for (const button of byId('outfit-pieces').querySelectorAll('[data-keep]')) {
    const item = catalog.find(piece => piece.key === button.dataset.keep);
    button.disabled = !canKeep(item);
    button.setAttribute('aria-pressed', String(keep[item.slot] === item.key));
  }
}

function toggleKeep(item) {
  if (!canKeep(item)) return;
  const wasKept = keep[item.slot] === item.key;
  if (wasKept) delete keep[item.slot];
  else keep[item.slot] = item.key;
  saveRotation();
  syncPins();
  if (pendingOutfit || !wasKept && shownOutfit?.[item.slot] !== item.key) void requestOutfit(false);
}

keep = eligiblePins(storedLook?.keep);

function showLaundry(item) {
  const count = dirty[item.key] ?? 0;
  laundry.setAttribute('aria-pressed', String(count > 0));
  laundry.textContent = count && quantity(item) > 1 ? `In laundry (${count}/${quantity(item)})` : 'In laundry';
}

const limit = (value, low, high) => Math.min(high, Math.max(low, value));
const metadata = item => [item.brand, item.color, item.size, item.slot === 'socks' ? item.quantity + (item.quantity === 1 ? ' pair' : ' pairs') : item.code]
  .filter(Boolean).join(' · ');
let gaps = 0;
const railPositions = catalog.map((item, index) => {
  if (index > 0 && item.slot !== catalog[index - 1].slot) gaps += .51;
  else if (index > 0 && item.slot === 'shoes') gaps += .68;
  return index + gaps;
});
const categoryButtons = categories.map(({slot, label}) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => select(catalog.findIndex(item => item.slot === slot)));
  byId('rack-categories').append(button);
  return {slot, button};
});

const garments = catalog.map((item, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'garment';
  button.dataset.slot = item.slot;
  button.dataset.shape = item.shape;
  button.setAttribute('aria-label', item.name + ', ' + item.color);
  const art = document.createElement('span');
  art.className = 'garment-art';
  const view = canvas(1, 1);
  view.setAttribute('aria-hidden', 'true');
  art.append(view);
  button.append(art);
  button.addEventListener('click', event => {
    if (event.detail === 0 || performance.now() >= ignoreClickBefore) select(index);
  });
  byId('garments').append(button);
  return {button, view, art, displayed:'', animation:null};
});

async function display(index, position, token = null) {
  const piece = catalog[index];
  const entry = garments[index];
  try {
    const source = await garmentFrame(piece, position);
    if ((token !== null && token !== presentation) || (token === null && index === current && angle !== 'front')) return;
    paint(entry.view, source);
    entry.displayed = position;
    entry.button.dataset.view = position;
  } catch (error) {
    if (token !== null && token === presentation) byId('angle-note').textContent = 'This view could not be loaded.';
    console.warn('Could not load garment photo ' + piece.key + ' (' + position + ').', error);
  }
}

function pose(index) {
  const spacing = limit(width * .172, 54, 136);
  const opening = limit(width * .094, 29, 63);
  const before = Math.floor(index);
  const after = Math.min(catalog.length - 1, before + 1);
  const center = railPositions[before] + (railPositions[after] - railPositions[before]) * (index - before);
  garments.forEach(({button}, position) => {
    const delta = railPositions[position] - center;
    const distance = Math.abs(delta);
    const offset = delta * spacing + Math.sign(delta) * opening * (1 - Math.exp(-2.9 * distance));
    const visible = Math.abs(offset) <= width / 2 + 110;
    button.dataset.visible = String(visible);
    button.style.setProperty('--offset', offset + 'px');
    button.style.setProperty('--yaw', limit(-delta * 39, -67, 67) + 'deg');
    button.style.setProperty('--scale', 1 - Math.min(.18, distance * .056));
    button.style.setProperty('--opacity', 1 - Math.min(.17, distance * .045));
    button.style.setProperty('--layer', String(30 - Math.floor(distance * 2)));
  });
}

function syncControls() {
  const piece = catalog[current];
  angles.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.angle === angle)));
  categoryButtons.forEach(({slot, button}) => button.setAttribute('aria-pressed', String(slot === piece.slot)));
  const illustrated = isIllustrated(piece, angle);
  byId('reference-label').textContent = piece.product || piece.referencePath ? 'Product photo' : 'View illustration';
  showLaundry(piece);
  syncPins();
  byId('details').textContent = metadata(piece) + (illustrated ? ' · Illustrated view' : '');
  byId('angle-note').textContent = angle + ' view of ' + piece.name + (illustrated ? ', rendered from product references.' : '.');
}

function select(index) {
  const destination = limit(index, 0, catalog.length - 1);
  if (destination !== current) {
    const old = current;
    current = destination;
    angle = 'front';
    presentation++;
    garments[old].animation?.cancel();
    if (garments[old].displayed !== 'front') void display(old, 'front');
  }
  pose(current);
  const piece = catalog[current];
  byId('index').textContent = String(current + 1).padStart(2, '0') + ' / ' + String(catalog.length).padStart(2, '0');
  byId('name').textContent = piece.name;
  previous.disabled = current === 0;
  next.disabled = current === catalog.length - 1;
  garments.forEach(({button}, i) => {
    button.dataset.selected = String(i === current);
    button.setAttribute('aria-pressed', String(i === current));
    button.tabIndex = i === current ? 0 : -1;
  });
  if (garments[current].displayed !== angle) void display(current, angle, presentation);
  syncControls();
}

async function changeAngle(value) {
  if (angle === value) return;
  const prior = angle;
  angle = value;
  const token = ++presentation;
  const {art, view} = garments[current];
  const entry = garments[current];
  const piece = catalog[current];
  syncControls();
  entry.animation?.cancel();

  try {
    const passesThroughSide = prior !== 'side' && value !== 'side';
    const views = await Promise.all([
      garmentFrame(piece, value),
      passesThroughSide ? garmentFrame(piece, 'side') : Promise.resolve(null),
    ]);
    if (token !== presentation) return;
    if (feelMotion) {
      entry.animation = art.animate([{transform:'rotateY(0deg)'}, {transform:'rotateY(72deg)'}], {duration:126, easing:'ease-in', fill:'forwards'});
      await entry.animation.finished;
      if (token !== presentation) return;
      if (passesThroughSide) {
        paint(view, views[1]);
        entry.animation.cancel();
        entry.animation = art.animate([{opacity:.78}, {opacity:1}], {duration:73, fill:'forwards'});
        await entry.animation.finished;
      }
    }
    if (token !== presentation) return;
    paint(view, views[0]);
    entry.displayed = value;
    entry.button.dataset.view = value;
    entry.animation?.cancel();
    if (feelMotion) entry.animation = art.animate([{transform:'rotateY(-63deg)'}, {transform:'rotateY(0deg)'}], {duration:175, easing:'ease-out'});
  } catch (error) {
    if (token === presentation && error.name !== 'AbortError') {
      angle = entry.displayed || 'front';
      entry.animation?.cancel();
      syncControls();
      byId('angle-note').textContent = 'This view could not be loaded.';
      console.warn('Could not load garment ' + piece.key + ' angle ' + value, error);
    }
  }
}

angles.forEach(button => button.addEventListener('click', () => void changeAngle(button.dataset.angle)));
previous.addEventListener('click', () => select(current - 1));
next.addEventListener('click', () => select(current + 1));

track.addEventListener('keydown', event => {
  const destination = {ArrowLeft:current - 1, ArrowRight:current + 1, Home:0, End:catalog.length - 1};
  if (!Object.hasOwn(destination, event.key)) return;
  event.preventDefault();
  select(destination[event.key]);
  if (event.target !== track) garments[current].button.focus({preventScroll:true});
});

track.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary) return;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY, index:current, moved:false};
});

track.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  if (!drag.moved) {
    if (Math.abs(dx) < 7 || Math.abs(dx) <= Math.abs(event.clientY - drag.y)) return;
    drag.moved = true;
    track.setPointerCapture(event.pointerId);
    track.classList.add('is-dragging');
  }
  drag.index = limit(current - dx / limit(width * .26, 84, 169), 0, catalog.length - 1);
  pose(drag.index);
});

function release(event, cancelled = false) {
  if (drag?.id !== event.pointerId) return;
  const { moved, index, x } = drag;
  drag = undefined;
  if (!moved) return;
  ignoreClickBefore = performance.now() + 240;
  track.classList.remove('is-dragging');
  const distance = event.clientX - x;
  let target = Math.round(index);
  if (target === current && Math.abs(distance) >= 32) target -= Math.sign(distance);
  select(cancelled ? current : target);
}
track.addEventListener('pointerup', event => release(event));
track.addEventListener('pointercancel', event => release(event, true));
track.addEventListener('lostpointercapture', event => { if (event.target === track) release(event, true); });
track.addEventListener('pointerleave', () => { if (drag && !drag.moved) drag = undefined; });

new ResizeObserver(() => {
  width = track.clientWidth;
  pose(drag?.index ?? current);
}).observe(track);

byId('reference').addEventListener('click', async () => {
  const piece = catalog[current];
  const activeAngle = angle;
  const source = byId('photo-source');
  if (!piece.product && !piece.referencePath) {
    try {
      const frame = await garmentFrame(piece, activeAngle);
      photo.src = frame.toDataURL('image/png');
      photo.alt = 'Illustration of ' + piece.name + ' from the ' + activeAngle;
    } catch {
      return;
    }
  } else {
    photo.alt = piece.name + ' product photo';
    photo.src = piece.referencePath || './assets/reference/' + piece.key + '.jpg';
    if (piece.product) source.href = piece.product;
  }
  byId('photo-title').textContent = piece.name;
  byId('photo-details').textContent = metadata(piece) + (piece.product || piece.referencePath ? '' : ' · Illustrated view');
  source.hidden = !piece.product;
  dialog.showModal();
});
byId('close-photo').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

const outfitForm = byId('outfit-form');
const generate = byId('generate');

async function post(path, data, signal) {
  const response = await fetch(path, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),
    signal,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}

function setLookStatus(text, visible = false) {
  const status = byId('look-source');
  status.textContent = text;
  status.classList.toggle('sr-only', !visible);
}

const lookSlots = [['top','Top'], ['outer','Outer layer'], ['bottom','Bottom'], ['socks','Socks'], ['shoes','Shoes']];

function restoreOutfit(look) {
  if (!look?.outfit) return null;
  const outfit = {};
  for (const [slot] of lookSlots) {
    const key = look.outfit[slot];
    if (!key && !keep[slot] && ['outer', 'socks'].includes(slot)) {
      outfit[slot] = null;
      continue;
    }
    const item = catalog.find(piece => piece.key === key && piece.slot === slot);
    if (!item || !fitsOccasion(item, occasion) || keep[slot] && keep[slot] !== key
      || !look.worn && !isClean(item)) return null;
    outfit[slot] = key;
  }
  return outfit;
}

function renderOutfit({outfit, message, worn = false}) {
  const pieces = byId('outfit-pieces');
  shownOutfit = outfit;
  outfitWorn = worn;
  woreThis.hidden = !outfit;
  woreThis.textContent = worn ? 'In laundry' : 'Wore this';
  woreThis.disabled = worn;
  setLookStatus(message || (outfit ? 'Outfit ready.' : ''), Boolean(message));
  if (!outfit) {
    pieces.replaceChildren();
    return;
  }
  const filled = lookSlots.filter(([key]) => outfit[key]);
  pieces.style.setProperty('--piece-count', filled.length);
  pieces.replaceChildren(...filled.map(([slot, label]) => {
    const index = catalog.findIndex(item => item.key === outfit[slot]);
    const item = catalog[index];
    const card = document.createElement('div');
    card.className = 'look-item';
    card.dataset.slot = slot;
    const viewItem = document.createElement('button');
    viewItem.type = 'button';
    viewItem.className = 'look-view';
    viewItem.setAttribute('aria-label', 'View ' + item.name + ', ' + item.color + ' on the rail');
    const keepItem = document.createElement('button');
    keepItem.type = 'button';
    keepItem.className = 'look-keep';
    keepItem.dataset.keep = item.key;
    keepItem.setAttribute('aria-label', 'Keep ' + item.name + ' when shuffling');
    keepItem.title = 'Keep when shuffling';
    keepItem.append(byId('keep-icon').content.cloneNode(true));
    keepItem.addEventListener('click', () => toggleKeep(item));
    const view = canvas(1, 1);
    view.setAttribute('aria-hidden', 'true');
    const category = document.createElement('span');
    category.className = 'look-item-slot';
    category.textContent = label + ' · ' + item.color;
    const name = document.createElement('span');
    name.className = 'look-item-name';
    name.textContent = item.name;
    viewItem.append(view, category, name);
    card.append(viewItem, keepItem);
    void garmentFrame(item).then(image => paint(view, image)).catch(() => {});
    viewItem.addEventListener('click', () => {
      select(index);
      track.focus({preventScroll:true});
      track.scrollIntoView({block:'start', behavior:feelMotion ? 'smooth' : 'auto'});
    });
    return card;
  }));
  syncPins();
}

async function requestOutfit(useAI) {
  pendingOutfit?.abort();
  const controller = new AbortController();
  pendingOutfit = controller;
  generate.disabled = true;
  generate.setAttribute('aria-busy', 'true');
  woreThis.disabled = true;
  setLookStatus('Styling…');
  try {
    const result = await post('/api/outfit', {occasion, recent, keep, unavailable:unavailable(), useAI}, controller.signal);
    if (controller.signal.aborted) return;
    if (!result.outfit && shownOutfit) {
      setLookStatus(result.message, true);
      return;
    }
    if (result.outfit && lookSlots.some(([slot]) => result.outfit[slot] !== recent[0]?.[slot])) {
      recent = [result.outfit, ...recent].slice(0, 32);
    }
    renderOutfit(result);
    saveRotation();
  } catch (error) {
    if (controller.signal.aborted) return;
    setLookStatus(error.message, true);
  } finally {
    if (pendingOutfit === controller) {
      pendingOutfit = null;
      generate.disabled = false;
      generate.removeAttribute('aria-busy');
      woreThis.disabled = outfitWorn;
    }
  }
}

outfitForm.addEventListener('submit', event => {
  event.preventDefault();
  void requestOutfit(true);
});
function showOccasion() {
  outfitForm.elements.occasion.value = occasion;
}

function startLook() {
  keep = eligiblePins(keep);
  showOccasion();
  renderOutfit({outfit:null});
  syncPins();
  saveRotation();
  void requestOutfit(false);
}

outfitForm.addEventListener('change', () => {
  occasion = outfitForm.elements.occasion.value;
  startLook();
});

function refreshDay() {
  const day = wardrobeDay();
  if (date === day.date) return;
  ({date, occasion} = day);
  keep = {};
  startLook();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshDay();
});
window.addEventListener('pageshow', refreshDay);

keepGarment.addEventListener('click', () => toggleKeep(catalog[current]));

laundry.addEventListener('click', () => {
  const item = catalog[current];
  if (dirty[item.key]) delete dirty[item.key];
  else dirty[item.key] = 1;
  keep = eligiblePins(keep);
  showLaundry(item);
  syncPins();
  const invalidated = !outfitWorn && !isClean(item) && shownOutfit?.[item.slot] === item.key;
  if (invalidated) renderOutfit({outfit:null});
  saveRotation();
  if (pendingOutfit || !shownOutfit) {
    void requestOutfit(false);
  }
});

woreThis.addEventListener('click', () => {
  if (!shownOutfit || outfitWorn) return;
  outfitWorn = true;
  for (const [slot, key] of Object.entries(shownOutfit)) {
    if (!key || slot === 'shoes') continue;
    const item = catalog.find(piece => piece.key === key);
    dirty[key] = Math.min(quantity(item), (dirty[key] ?? 0) + 1);
  }
  keep = eligiblePins(keep);
  saveRotation();
  showLaundry(catalog[current]);
  syncPins();
  woreThis.textContent = 'In laundry';
  woreThis.disabled = true;
  setLookStatus('Worn pieces moved to laundry.');
});

select(current);
showOccasion();
const restored = restoreOutfit(storedLook);
if (restored) renderOutfit({outfit:restored, worn:storedLook.worn === true});
else void requestOutfit(false);
const loadOrder = catalog.map((item, index) => index).sort((a, b) => Math.abs(a - current) - Math.abs(b - current));
loadOrder.filter(index => index !== current).forEach(index => void display(index, 'front'));
