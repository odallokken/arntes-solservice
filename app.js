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
  if (error && coords && !el('results').hidden) {
    message += ` Soltidene som vises gjelder fortsatt ${coords.name}.`;
  }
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
  const minutes = Math.round(ms / 60000);
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

function cancelRequest() {
  requestId++;
  searchController?.abort();
  searchController = null;
  el('sunForm').removeAttribute('aria-busy');
  el('results').removeAttribute('aria-busy');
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
  const isToday = dateInput.value === formatDateInput(new Date());
  el('today').disabled = isToday;
  if (!dateInput.value || !dateInput.validity.valid) {
    el('results').hidden = true;
    showStatus('Velg en gyldig dato mellom 1900 og 2100.', true);
    return;
  }
  if (!coords) {
    el('results').hidden = true;
    return;
  }
  const [year, month, day] = dateInput.value.split('-').map(Number);
  solarData = noaaSolar(year, month, day, coords.lat, coords.lng);
  el('context').textContent = `${coords.name} · ${dateFormat.format(new Date(Date.UTC(year, month - 1, day)))}`;
  const daylight = formatDaylight(solarData.daylightMs);
  el('daylightHours').textContent = String(daylight.hours);
  el('daylightMinutes').textContent = String(daylight.minutes);
  el('daylight').setAttribute('aria-label', `${daylight.hours} timer og ${daylight.minutes} minutter dagslys`);
  el('daylightHeading').textContent = isToday ? 'Dagslyset i dag' : 'Dagslys denne dagen';
  el('dayBadge').textContent = isToday ? 'I dag' : 'Valgt dato';
  el('sunrise').textContent = solarData.sunrise ? timeFormat.format(solarData.sunrise) : '–';
  el('sunset').textContent = solarData.sunset ? timeFormat.format(solarData.sunset) : '–';
  const isPolar = solarData.type !== 'normal';
  el('polar').hidden = !isPolar;
  el('polar').textContent = solarData.type === 'midnight_sun'
    ? 'Midnattssol – sola er over horisonten hele døgnet.'
    : 'Mørketid – sola kommer ikke over horisonten denne dagen.';
  el('daylightDescription').textContent = isPolar
    ? 'beregnet dagslys denne dagen' : 'fra soloppgang til solnedgang';
  el('results').hidden = false;
  drawSunArc(solarData);
}

async function searchPlace(event) {
  event.preventDefault();
  if (!el('sunForm').reportValidity()) return;
  cancelRequest();
  if (!locationInput.value.trim()) {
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
  el('results').setAttribute('aria-busy', 'true');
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
      el('results').removeAttribute('aria-busy');
    }
  }
}

function locate() {
  cancelRequest();
  const id = requestId;
  if (!navigator.geolocation) {
    showStatus('Nettleseren støtter ikke posisjon. Skriv et stedsnavn i stedet.', true);
    return;
  }
  el('sunForm').setAttribute('aria-busy', 'true');
  el('results').setAttribute('aria-busy', 'true');
  showStatus('Finner din posisjon …');
  navigator.geolocation.getCurrentPosition(position => {
    if (id !== requestId) return;
    el('sunForm').removeAttribute('aria-busy');
    el('results').removeAttribute('aria-busy');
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
    el('results').removeAttribute('aria-busy');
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
  const y = H - 28;
  ctx.strokeStyle = '#627890';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(24, y);
  ctx.lineTo(W - 24, y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (data.type !== 'normal') {
    canvas.setAttribute('aria-label', data.type === 'midnight_sun'
      ? 'Midnattssol: sola er over horisonten hele døgnet.'
      : 'Mørketid: sola er under horisonten hele døgnet.');
    el('arcNote').textContent = 'Ingen soloppgang eller solnedgang denne dagen.';
    el('arcNote').classList.remove('sun-is-up');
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
  const peak = 0;
  const gradient = ctx.createLinearGradient(left, 0, right, 0);
  gradient.addColorStop(0, 'rgba(244,164,41,.02)');
  gradient.addColorStop(.5, 'rgba(244,164,41,.20)');
  gradient.addColorStop(1, 'rgba(244,164,41,.02)');
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.quadraticCurveTo(middle, peak, right, y);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.quadraticCurveTo(middle, peak, right, y);
  ctx.strokeStyle = '#f4a429';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const dot = (cx, cy, radius, color) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  dot(left, y, 4, '#fbbf24');
  dot(right, y, 4, '#fb923c');
  const now = Date.now();
  const sunIsUp = now >= rise && now <= set;
  if (sunIsUp) {
    const fraction = (now - rise) / (set - rise);
    const sunY = y - 2 * fraction * (1 - fraction) * (y - peak);
    dot(x(now), sunY, 20, 'rgba(251,191,36,.15)');
    dot(x(now), sunY, 11, '#fbbf24');
  }
  const isToday = dateInput.value === formatDateInput(new Date());
  el('arcNote').textContent = !isToday ? 'Illustrert solbane for valgt dato.'
    : sunIsUp ? 'Sola er oppe nå'
    : now < rise ? `Sola står opp kl. ${timeFormat.format(data.sunrise)}`
    : 'Sola har gått ned for i dag';
  el('arcNote').classList.toggle('sun-is-up', sunIsUp);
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
  showStatus('Trykk «Søk» for å se dagslyset på dette stedet.');
});
setInterval(() => {
  if (solarData && !el('results').hidden) render();
}, 60000);
