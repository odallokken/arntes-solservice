'use strict';

const el = id => document.getElementById(id);
const locationInput = el('locationInput');
const dateInput = el('dateInput');
const storageKey = 'arntes_solservice_location';
const timeFormat = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit' });
const dateFormat = new Intl.DateTimeFormat('nb-NO', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
let coords = null;
let solarData = null;
let requestId = 0;
let searchController = null;

function showStatus(message, error = false) {
  el('status').textContent = message;
  el('status').classList.toggle('error', error);
}

function validLocation(value) {
  return value && Number.isFinite(value.lat) && Math.abs(value.lat) <= 90
    && Number.isFinite(value.lng) && Math.abs(value.lng) <= 180
    && typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 200;
}

function formatDateInput(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDaylight(ms) {
  const seconds = Math.round(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

function cancelRequest() {
  requestId++;
  searchController?.abort();
  searchController = null;
  el('sunForm').removeAttribute('aria-busy');
}

function applyLocation(location) {
  coords = location;
  locationInput.value = location.name;
  showStatus('');
  render();
  try {
    localStorage.setItem(storageKey, JSON.stringify(location));
  } catch (error) {
    console.warn('Kunne ikke lagre valgt sted.', error);
    showStatus('Soltidene er klare, men nettleseren kunne ikke huske stedet til neste besøk.');
  }
}

function render() {
  el('previousDay').disabled = !dateInput.value || dateInput.value <= dateInput.min;
  el('nextDay').disabled = !dateInput.value || dateInput.value >= dateInput.max;
  if (!dateInput.value || !dateInput.validity.valid) {
    el('results').hidden = true;
    showStatus('Velg en gyldig dato mellom 1900 og 2100.', true);
    return;
  }
  if (!coords || locationInput.value.trim() !== coords.name) {
    el('results').hidden = true;
    return;
  }
  const [year, month, day] = dateInput.value.split('-').map(Number);
  solarData = noaaSolar(year, month, day, coords.lat, coords.lng);
  el('context').textContent = `${coords.name} · ${dateFormat.format(new Date(Date.UTC(year, month - 1, day)))}`;
  el('daylight').textContent = formatDaylight(solarData.daylightMs);
  el('sunrise').textContent = solarData.sunrise ? timeFormat.format(solarData.sunrise) : '–';
  el('sunset').textContent = solarData.sunset ? timeFormat.format(solarData.sunset) : '–';
  const isPolar = solarData.type !== 'normal';
  el('polar').hidden = !isPolar;
  el('polar').textContent = solarData.type === 'midnight_sun'
    ? 'Midnattssol – sola er over horisonten hele døgnet.'
    : 'Mørketid – sola kommer ikke over horisonten denne dagen.';
  el('arcNote').textContent = isPolar
    ? 'Ingen soloppgang eller solnedgang denne dagen.'
    : 'Soloppgang til venstre, solnedgang til høyre. Prikken viser sola akkurat nå når den er oppe på valgt dato.';
  el('results').hidden = false;
  drawSunArc(solarData);
}

async function searchPlace(event) {
  event.preventDefault();
  if (!el('sunForm').reportValidity()) return;
  cancelRequest();
  if (!locationInput.value.trim()) {
    el('results').hidden = true;
    showStatus('Skriv et stedsnavn eller bruk «Min posisjon».', true);
    return;
  }
  if (coords && locationInput.value.trim() === coords.name) {
    showStatus('');
    render();
    return;
  }
  const id = requestId;
  const controller = new AbortController();
  searchController = controller;
  el('sunForm').setAttribute('aria-busy', 'true');
  el('results').hidden = true;
  showStatus('Søker etter sted …');
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const query = encodeURIComponent(locationInput.value.trim());
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&accept-language=no`,
      { signal: controller.signal },
    );
    if (!response.ok) throw new Error(`Stedstjenesten svarte med HTTP ${response.status}. Prøv igjen senere.`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Stedstjenesten sendte ugyldige data. Prøv igjen senere.');
    if (!data.length) throw new Error('Fant ikke stedet. Prøv et mer presist stedsnavn.');
    const location = {
      lat: Number.parseFloat(data[0].lat), lng: Number.parseFloat(data[0].lon),
      name: typeof data[0].display_name === 'string' ? data[0].display_name.split(',')[0].trim() : '',
    };
    if (!validLocation(location)) throw new Error('Stedstjenesten sendte ugyldige koordinater. Prøv igjen senere.');
    if (id === requestId) applyLocation(location);
  } catch (error) {
    if (id !== requestId) return;
    console.warn('Stedssøk mislyktes.', error);
    showStatus(error.name === 'AbortError'
      ? 'Stedssøket tok for lang tid. Prøv igjen.'
      : error instanceof TypeError ? 'Kunne ikke kontakte stedstjenesten. Sjekk nettet og prøv igjen.'
      : error.message, true);
  } finally {
    clearTimeout(timeout);
    if (id === requestId) {
      searchController = null;
      el('sunForm').removeAttribute('aria-busy');
    }
  }
}

function locate() {
  cancelRequest();
  const id = requestId;
  el('results').hidden = true;
  if (!navigator.geolocation) {
    showStatus('Nettleseren støtter ikke posisjon. Skriv et stedsnavn i stedet.', true);
    return;
  }
  el('sunForm').setAttribute('aria-busy', 'true');
  showStatus('Finner din posisjon …');
  navigator.geolocation.getCurrentPosition(position => {
    if (id !== requestId) return;
    el('sunForm').removeAttribute('aria-busy');
    const { latitude: lat, longitude: lng } = position.coords;
    const location = { lat, lng, name: `Din posisjon (${lat.toFixed(3)}, ${lng.toFixed(3)})` };
    if (!validLocation(location)) {
      showStatus('Nettleseren sendte ugyldige koordinater. Prøv igjen.', true);
      return;
    }
    applyLocation(location);
  }, error => {
    if (id !== requestId) return;
    el('sunForm').removeAttribute('aria-busy');
    console.warn('Kunne ikke hente posisjon.', error);
    showStatus(error.code === 1
      ? 'Posisjonstilgang er avslått. Tillat posisjon i nettleseren eller skriv et sted.'
      : 'Kunne ikke hente posisjon. Prøv igjen eller skriv et sted.', true);
  }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
}

function changeDate(step) {
  if (!dateInput.value || !dateInput.validity.valid) dateInput.value = formatDateInput(new Date());
  if (step === 0) dateInput.value = formatDateInput(new Date());
  else dateInput.stepUp(step);
  showStatus('');
  render();
}

function drawSunArc(data) {
  const canvas = el('sunArcCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0d1b2a';
  ctx.fillRect(0, 0, W, H);
  const y = H - 38;
  ctx.strokeStyle = '#627890';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(24, y);
  ctx.lineTo(W - 24, y);
  ctx.stroke();
  if (data.type !== 'normal') {
    canvas.setAttribute('aria-label', data.type === 'midnight_sun'
      ? 'Midnattssol: sola er over horisonten hele døgnet.'
      : 'Mørketid: sola er under horisonten hele døgnet.');
    ctx.fillStyle = data.type === 'midnight_sun' ? '#fbbf24' : '#b0c2d6';
    ctx.beginPath();
    ctx.arc(W / 2, data.type === 'midnight_sun' ? 55 : y + 18, 10, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const rise = data.sunrise.getTime(), set = data.sunset.getTime();
  const start = (data.dawn?.getTime() ?? rise - 3600000) - 1800000;
  const end = (data.dusk?.getTime() ?? set + 3600000) + 1800000;
  const x = time => 36 + (time - start) / (end - start) * (W - 72);
  const left = x(rise), right = x(set), middle = (left + right) / 2;
  const peak = 10;
  const gradient = ctx.createLinearGradient(left, 0, right, 0);
  gradient.addColorStop(0, 'rgba(251,191,36,.08)');
  gradient.addColorStop(.5, 'rgba(251,191,36,.25)');
  gradient.addColorStop(1, 'rgba(251,146,60,.08)');
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.quadraticCurveTo(middle, peak, right, y);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.quadraticCurveTo(middle, peak, right, y);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const dot = (cx, cy, radius, color) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  dot(left, y, 5, '#fbbf24');
  dot(right, y, 5, '#fb923c');
  const now = Date.now();
  if (now >= rise && now <= set) {
    const fraction = (now - rise) / (set - rise);
    dot(x(now), y - 2 * fraction * (1 - fraction) * (y - peak), 9, '#fbbf24');
  }
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(timeFormat.format(data.sunrise), left, H - 10);
  ctx.fillStyle = '#fb923c';
  ctx.fillText(timeFormat.format(data.sunset), right, H - 10);
  canvas.setAttribute('aria-label',
    `Illustrert solbane fra soloppgang ${timeFormat.format(data.sunrise)} til solnedgang ${timeFormat.format(data.sunset)}.`);
}

dateInput.value = formatDateInput(new Date());
coords = { lat: 59.9139, lng: 10.7522, name: 'Oslo' };
let savedLocationWarning = '';
try {
  const stored = localStorage.getItem(storageKey);
  if (stored !== null) {
    const saved = JSON.parse(stored);
    if (!validLocation(saved)) throw new Error('Ugyldig lagret sted.');
    coords = saved;
  }
} catch (error) {
  console.warn('Kunne ikke lese lagret sted.', error);
  savedLocationWarning = 'Kunne ikke lese lagret sted. Viser Oslo; du kan velge et annet sted.';
}
locationInput.value = coords.name;
el('timezone').textContent = `Klokkeslett vises i nettleserens tidssone: ${timeFormat.resolvedOptions().timeZone}.`;
render();
if (savedLocationWarning) showStatus(savedLocationWarning);
el('sunForm').addEventListener('submit', searchPlace);
el('locate').addEventListener('click', locate);
el('previousDay').addEventListener('click', () => changeDate(-1));
el('nextDay').addEventListener('click', () => changeDate(1));
el('today').addEventListener('click', () => changeDate(0));
dateInput.addEventListener('change', () => { showStatus(''); render(); });
locationInput.addEventListener('input', () => {
  cancelRequest();
  el('results').hidden = true;
  showStatus('Trykk «Vis solmelding» for å søke etter stedet.');
});
setInterval(() => {
  if (solarData && !el('results').hidden) drawSunArc(solarData);
}, 60000);
