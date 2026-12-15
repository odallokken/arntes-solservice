(() => {
  'use strict';

  const PLAYERS = ['Arnt', 'Ola', 'Ørjan'];
  const LEGACY_KEY = 'solmelding_backgammon_v1';
  const API = '/.netlify/functions/scores';
  const WIN_CLIPS = [
    'ta_deg_sammen', 'hitler_nein', 'fy_skamme_deg', 'dere_ma_skamme_dere',
    'huff_det_gar_aldri_bra', 'sa_jaevla_dum_trudde_ikke_jeg_du_var', 'hva_faen',
    'maser_som_et_lokomotiv', 'nei_fytti_helvette_faen', 'noe_sa_jaevlig',
    'vi_har_juksa', 'vi_har_forsokt_a_lure_systemet',
    'jeg_har_fortsatt_mange_ubesvarte_sporsmal', 'det_er_uakseptabelt',
    'din_jaevla_bavian', 'kjoss_meg_pa_mandan',
  ];
  const OLA_WIN_CLIPS = ['bravo', 'det_er_jaevlig_bra'];
  const SOUND_ORDER_KEY = 'solmelding_backgammon_sounds_v1';
  const SOUND_POOLS = { ola: OLA_WIN_CLIPS, others: WIN_CLIPS };
  const GAME_TYPES = ['Vanlig seier', 'Gammon', 'Backgammon'];
  const VIEWS = { Overview: 'bgOverviewPanel', Result: 'bgResultPanel', Stats: 'bgStatsPanel', History: 'bgHistoryView' };
  const LUCK_PLAYERS = [
    { id: 'Orjan', name: 'Ørjan', percent: 110, verdict: 'Over alle grenser' },
    { id: 'Arnt', name: 'Arnt', percent: 35, verdict: 'Litt medvind' },
    { id: 'Ola', name: 'Ola', percent: 6, verdict: 'Resten er ren ferdighet' },
  ];
  const el = id => document.getElementById(id);
  const dialog = el('bgMode');
  const dateLabel = new Intl.DateTimeFormat('nb-NO', {
    timeZone: 'Europe/Oslo', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  let lastNonna = null, taps = 0, returnFocus = null, unlocked = false, results = [], legacy = [];
  let generation = 0, busy = false, pendingResult = null, pendingUndo = null;
  let rating = null;
  const ratingLabel = value => value.toLocaleString('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let winSound = null, retrySound = null;
  let soundOrder = null, soundStorageAvailable = true;
  let luckFrame = null;
  const luckMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function renderLuck(fraction) {
    for (const player of LUCK_PLAYERS) {
      const id = 'bgLuck' + player.id, value = Math.round(player.percent * fraction);
      el(id + 'Bar').value = value;
      el(id + 'Bar').style.setProperty('--bg-luck-heat', `${Math.max(0, (value - 90) / 20) * 100}%`);
      el(id + 'Bar').dataset.vibrating = String(value > 90 && fraction < 1);
      el(id + 'Bar').setAttribute('aria-valuetext', `${value} % flaks`);
      el(id + 'Value').textContent = `${value} %`;
      el(id + 'Note').textContent = fraction === 1 ? player.verdict : 'Beregner flaksindeks …';
      el(id).dataset.overload = String(value > 100);
    }
  }
  function luckIsVisible() {
    return dialog.open && !el('bgScores').hidden && !el('bgOverviewPanel').hidden
      && el('bgLuckMeter').open && !document.hidden;
  }
  function closeLuckPhoto() {
    if (el('bgLuckPhoto').open) el('bgLuckPhoto').close();
  }
  const luckImage = el('bgLuckPhotoImage');
  function photoLoaded() {
    luckImage.dataset.ready = 'true';
    status('', false, 'bgLuckPhotoStatus');
  }
  function finishLuck(showPhoto = false) {
    if (luckFrame !== null) window.cancelAnimationFrame(luckFrame);
    luckFrame = null;
    renderLuck(1);
    status('Analyse fullført. ' + LUCK_PLAYERS.map(player => `${player.name}: ${player.percent} %`).join(' · '), false, 'bgLuckStatus');
    if (showPhoto && luckIsVisible() && !el('bgLuckPhoto').open) {
      if (luckImage.complete && luckImage.naturalWidth > 0) photoLoaded();
      else if (luckImage.dataset.ready !== 'true' && el('bgLuckPhotoStatus').dataset.error !== 'true') {
        status('Laster bildet …', false, 'bgLuckPhotoStatus');
      }
      el('bgLuckPhoto').showModal();
      el('bgLuckPhotoClose').focus();
    }
  }
  function startLuck() {
    if (luckFrame !== null) window.cancelAnimationFrame(luckFrame);
    luckFrame = null;
    if (!luckIsVisible()) return;
    closeLuckPhoto();
    // Start the request explicitly; hidden dialogs can defer native lazy loading.
    if (!luckImage.src || el('bgLuckPhotoStatus').dataset.error === 'true') {
      status('', false, 'bgLuckPhotoStatus');
      luckImage.src = luckImage.dataset.src;
    }
    el('bgLuckMeter').scrollIntoView({ block: 'start', behavior: 'instant' });
    renderLuck(0);
    status('Analyserer flaksnivå …', false, 'bgLuckStatus');
    if (luckMotion.matches) { finishLuck(true); return; }
    const start = window.performance.now();
    let checking = false;
    const frame = now => {
      const progress = Math.min(Math.max((now - start) / 5200, 0), 1);
      const fraction = 1 - (1 - progress) ** 2;
      if (progress >= .6 && !checking) {
        checking = true;
        status('Kontrollerer høye utslag …', false, 'bgLuckStatus');
      }
      renderLuck(fraction);
      if (progress < 1) luckFrame = window.requestAnimationFrame(frame);
      else finishLuck(true);
    };
    luckFrame = window.requestAnimationFrame(frame);
  }
  el('bgLuckMeter').addEventListener('toggle', () => {
    if (el('bgLuckMeter').open) startLuck();
    else {
      if (luckFrame !== null) finishLuck();
      closeLuckPhoto();
    }
  });
  el('bgLuckPhotoClose').addEventListener('click', closeLuckPhoto);
  luckImage.addEventListener('error', () => {
    luckImage.dataset.ready = 'false';
    status('Bildet kunne ikke lastes. Lukk og åpne Luck-O-Meter for å prøve igjen.', true, 'bgLuckPhotoStatus');
  });
  luckImage.addEventListener('load', photoLoaded);
  luckMotion.addEventListener('change', () => {
    if (luckMotion.matches && luckFrame !== null) finishLuck(true);
  });

  function nextWinClip(winner) {
    try {
      const saved = soundStorageAvailable && localStorage.getItem(SOUND_ORDER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        for (const [key, clips] of Object.entries(SOUND_POOLS)) {
          const pool = parsed?.[key];
          if (!pool || !Array.isArray(pool.remaining)
              || new Set(pool.remaining).size !== pool.remaining.length
              || pool.remaining.some(clip => !clips.includes(clip))
              || (pool.last !== null && !clips.includes(pool.last))
              || pool.remaining.includes(pool.last)) throw new Error('Ugyldig lagret lydrekkefølge.');
        }
        soundOrder = parsed;
      }
    } catch (error) {
      soundStorageAvailable = false;
      console.warn('Kunne ikke lese lydrekkefølgen. Bruker rekkefølgen i minnet:', error);
    }
    if (!soundOrder) soundOrder = { ola: { remaining: [], last: null }, others: { remaining: [], last: null } };
    const key = winner === 'Ola' ? 'ola' : 'others', pool = soundOrder[key];
    if (!pool.remaining.length) {
      pool.remaining = [...SOUND_POOLS[key]];
      for (let i = pool.remaining.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool.remaining[i], pool.remaining[j]] = [pool.remaining[j], pool.remaining[i]];
      }
      if (pool.remaining[0] === pool.last) {
        const j = 1 + Math.floor(Math.random() * (pool.remaining.length - 1));
        [pool.remaining[0], pool.remaining[j]] = [pool.remaining[j], pool.remaining[0]];
      }
    }
    const clip = pool.remaining.shift();
    pool.last = clip;
    try { if (soundStorageAvailable) localStorage.setItem(SOUND_ORDER_KEY, JSON.stringify(soundOrder)); }
    catch (error) {
      soundStorageAvailable = false;
      console.warn('Lydrekkefølgen beholdes bare til siden lukkes:', error);
    }
    return clip;
  }

  function resetTaps() { lastNonna = null; taps = 0; }
  function status(message, error = false, id = 'bgStatus') {
    el(id).textContent = message;
    el(id).dataset.error = String(error);
  }
  function stopWinSound() {
    const sound = winSound;
    winSound = null;
    retrySound = null;
    el('bgSoundControl').hidden = true;
    status('', false, 'bgSoundStatus');
    if (!sound) return;
    clearTimeout(sound.timer);
    sound.controller.abort();
    if (sound.source) {
      sound.source.onended = null;
      sound.source.stop();
      sound.source.disconnect();
    }
    if (sound.context && sound.context.state !== 'closed') {
      sound.context.close().catch(error => console.warn('Kunne ikke lukke resultatlyden:', error));
    }
    solReleaseAudioPlayback();
  }
  function prepareWinSound(clip) {
    stopWinSound();
    const sound = { clip, controller: new AbortController(), context: null, source: null, timer: null };
    winSound = sound;
    try {
      solClaimAudioPlayback();
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      sound.context = new AudioContext();
      // Unlock audio during the submit gesture, but stay silent until the server confirms.
      sound.ready = sound.context.resume().then(() => null, error => error);
    } catch (error) {
      sound.ready = Promise.resolve(error);
    }
    return sound;
  }
  function soundFailed(sound, error) {
    if (winSound !== sound) return;
    console.warn('Kunne ikke spille resultatlyden:', error);
    stopWinSound();
    retrySound = sound.clip;
    status('Poengene er lagret, men lyden kunne ikke spilles. Prøv «Spill av lyd».', true, 'bgSoundStatus');
    el('bgSoundControl').textContent = 'Spill av lyd';
    el('bgSoundControl').hidden = false;
  }
  async function playWinSound(sound) {
    if (winSound !== sound) return;
    if (!dialog.open || document.hidden) { stopWinSound(); return; }
    el('bgSoundControl').textContent = 'Stopp lyd';
    el('bgSoundControl').hidden = false;
    status('Laster resultatlyd …', false, 'bgSoundStatus');
    sound.timer = setTimeout(() => soundFailed(sound, new Error('Lydklippet svarte ikke innen fristen.')), 12000);
    try {
      const error = await sound.ready;
      if (winSound !== sound) return;
      if (error) throw error;
      if (sound.context.state !== 'running') throw new Error('Nettleseren har satt lyden på pause.');
      const response = await fetch(`audio/backgammon/${sound.clip}.mp3`, { signal: sound.controller.signal });
      if (!response.ok) throw new Error(`Lydklippet svarte med HTTP ${response.status}.`);
      const buffer = await sound.context.decodeAudioData(await response.arrayBuffer());
      if (winSound !== sound) return;
      if (!dialog.open || document.hidden) { stopWinSound(); return; }
      const source = sound.context.createBufferSource();
      source.buffer = buffer;
      source.connect(sound.context.destination);
      source.onended = () => { if (winSound === sound) stopWinSound(); };
      source.start();
      sound.source = source;
      clearTimeout(sound.timer);
      status('', false, 'bgSoundStatus');
    } catch (error) { soundFailed(sound, error); }
  }
  function setBusy(value) {
    busy = value;
    el('bgResultFields').disabled = value;
    for (const id of ['bgRefresh', 'bgRetry', 'bgImportFile', 'bgLogout']) el(id).disabled = value;
    el('bgPinForm').querySelector('button').disabled = value;
    el('bgPin').disabled = value;
    el('bgUndo').disabled = value || !results.some(entry => !entry.seed);
    el('bgImport').disabled = value || legacy.length === 0;
  }
  function validEntry(entry) {
    return entry && typeof entry.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(entry.id)
      && PLAYERS.includes(entry.winner) && PLAYERS.includes(entry.loser) && entry.winner !== entry.loser
      && Number.isSafeInteger(entry.points) && entry.points > 0
      && Number.isSafeInteger(entry.at) && entry.at >= 0 && entry.at <= 8640000000000000;
  }
  function parseResults(data, imported = false) {
    if (!data || data.version !== 1 || !Array.isArray(data.results)) throw new Error('Ugyldige poengdata.');
    const ids = new Set();
    for (const entry of data.results) {
      if (!validEntry(entry) || ids.has(entry.id)
          || (imported ? entry.id.startsWith('seed-') || entry.seed : typeof entry.seed !== 'boolean')) {
        throw new Error('En registrering er ugyldig.');
      }
      ids.add(entry.id);
    }
    if (!imported && data.results.filter(entry => entry.seed).length !== 6) {
      throw new Error('Serverens startpoeng mangler.');
    }
    return data.results;
  }
  function accept(data) {
    results = data.results;
    rating = data.rating;
  }
  async function api(method, data, action, enteredPin) {
    const current = generation;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(API, {
        method, credentials: 'same-origin', headers: {
          ...(action ? { 'X-Scores-Session': action } : {}),
          ...(action === 'login' ? { 'X-Scores-Pin': enteredPin } : {}),
          ...(data ? { 'Content-Type': 'application/json' } : {}),
        },
        body: data ? JSON.stringify(data) : undefined, signal: controller.signal, cache: 'no-store',
      });
      if (!response.headers.get('Content-Type')?.includes('application/json')) {
        throw new Error(response.status === 429
          ? 'For mange forespørsler. Vent et minutt og prøv igjen.'
          : 'Poengtjenesten er ikke tilgjengelig. Siden må åpnes fra Netlify.');
      }
      const result = await response.json();
      if (response.status === 401 && !action && current === generation) {
        if (!unlocked) return null;
        lockRoom('Økten er utløpt. Logg inn på nytt. Kontroller siste resultat før du prøver igjen.');
      }
      if (!response.ok) throw new Error(result.error || 'Poengtjenesten svarte med en feil.');
      if (action === 'logout') {
        if (!result.loggedOut) throw new Error('Utloggingen ble ikke bekreftet.');
        return;
      }
      parseResults(result);
      if (!result.rating || result.rating.version !== 1
          || PLAYERS.some(name => !Number.isFinite(result.rating.current?.[name]) || !Number.isFinite(result.rating.base?.[name]))) {
        throw new Error('Ratingdata mangler eller er ugyldige. Last siden på nytt og prøv igjen.');
      }
      return result;
    } finally { clearTimeout(timer); }
  }
  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function showView(name, focus = false) {
    if (name !== 'Overview') {
      if (luckFrame !== null) finishLuck();
      closeLuckPhoto();
    }
    for (const [view, panel] of Object.entries(VIEWS)) {
      const selected = view === name, tab = el('bgTab' + view);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      el(panel).hidden = !selected;
    }
    dialog.scrollTop = 0;
    if (focus) el('bgTab' + name).focus();
  }
  function gameStats(entries, player, opponent) {
    const stats = { wins: [0, 0, 0], losses: [0, 0, 0], points: [0, 0], start: [0, 0], other: [0, 0] };
    for (const entry of entries) {
      const won = entry.winner === player;
      if (!won && entry.loser !== player) continue;
      if (opponent && (won ? entry.loser : entry.winner) !== opponent) continue;
      const side = won ? 0 : 1;
      if (entry.seed) stats.start[side] += entry.points;
      else if (entry.points >= 1 && entry.points <= 3) {
        (won ? stats.wins : stats.losses)[entry.points - 1]++;
        stats.points[side] += entry.points;
      } else stats.other[side] += entry.points;
    }
    return stats;
  }
  function renderStats() {
    const player = el('bgStatsPlayer').value, opponent = el('bgStatsOpponent').value;
    const stats = gameStats(results, player, opponent);
    const wins = stats.wins.reduce((sum, count) => sum + count, 0);
    const losses = stats.losses.reduce((sum, count) => sum + count, 0);
    const games = wins + losses, rival = opponent || 'Motspillerne';
    el('bgStatsSummary').textContent = `${games} registrerte partier · ${stats.points[0]}–${stats.points[1]} poeng i disse partiene.`;
    el('bgStatsMetrics').replaceChildren(...[
      ['Seire', wins], ['Tap', losses], ['Seiersandel', games ? `${Math.round(wins / games * 100)} %` : '–'],
    ].map(([label, value]) => {
      const card = node('div', undefined, 'bg-total');
      card.append(node('span', label), node('strong', String(value)));
      return card;
    }));
    el('bgStatsCaption').textContent = `${player} mot ${opponent || 'alle motspillere'} · antall seire etter type`;
    el('bgStatsWinner').textContent = player;
    el('bgStatsRival').textContent = rival;
    el('bgStatsRows').replaceChildren(...GAME_TYPES.map((name, index) => {
      const row = node('tr'), heading = node('th', name);
      heading.scope = 'row';
      heading.append(node('small', `${index + 1} poeng`));
      const won = node('td', String(stats.wins[index])), lost = node('td', String(stats.losses[index]));
      won.dataset.leading = String(stats.wins[index] > stats.losses[index]);
      lost.dataset.leading = String(stats.losses[index] > stats.wins[index]);
      row.append(heading, won, lost);
      return row;
    }));
    el('bgStatsExcluded').textContent = `Utenfor partistatistikken (${player}–${opponent || 'motspillerne'}): `
      + `startpoeng ${stats.start[0]}–${stats.start[1]}, andre poeng ${stats.other[0]}–${stats.other[1]}.`;
  }
  function updateStatsOpponent() {
    const player = el('bgStatsPlayer').value, select = el('bgStatsOpponent'), previous = select.value;
    select.replaceChildren(new Option('Alle motspillere', ''),
      ...PLAYERS.filter(name => name !== player).map(name => new Option(name, name)));
    select.value = previous !== player ? previous : '';
    renderStats();
  }
  function renderRating() {
    const sorted = [...PLAYERS].sort((a, b) => rating.current[b] - rating.current[a]);
    el('bgRatings').replaceChildren(...sorted.map(name => {
      const place = sorted.findIndex(player => rating.current[player] === rating.current[name]) + 1;
      const row = node('li');
      row.dataset.leader = String(place === 1);
      row.append(node('span', String(place), 'bg-rating-rank'), node('span', name, 'bg-rating-name'),
        node('strong', ratingLabel(rating.current[name]), 'bg-rating-value'),
        node('small', `Start: ${rating.base[name].toLocaleString('nb-NO')}`, 'bg-rating-base'));
      return row;
    }));
  }
  function render() {
    renderRating();
    const matrix = PLAYERS.map(() => PLAYERS.map(() => 0));
    for (const entry of results) matrix[PLAYERS.indexOf(entry.winner)][PLAYERS.indexOf(entry.loser)] += entry.points;
    const totals = matrix.map(row => row.reduce((a, b) => a + b, 0));
    const top = Math.max(...totals), tied = totals.filter(total => total === top).length > 1;
    el('bgTotals').replaceChildren(...PLAYERS.map((name, index) => {
      const card = node('div', undefined, 'bg-total');
      card.dataset.leader = String(totals[index] === top);
      card.append(node('span', name), node('strong', String(totals[index])),
        node('small', totals[index] === top ? (tied ? 'Delt ledelse' : 'I ledelsen') : 'poeng'));
      return card;
    }));
    el('bgPairs').replaceChildren(...[[0, 1], [0, 2], [2, 1]].map(([a, b]) => {
      const pair = node('button', undefined, 'bg-pair');
      pair.type = 'button';
      pair.setAttribute('aria-label', `${PLAYERS[a]}: ${matrix[a][b]} poeng mot ${PLAYERS[b]}. ${PLAYERS[b]}: ${matrix[b][a]} poeng mot ${PLAYERS[a]}. Vis statistikk.`);
      const arrow = node('span', '→', 'bg-pair-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      pair.append(node('span', PLAYERS[a]), node('strong', `${matrix[a][b]} – ${matrix[b][a]}`), node('span', PLAYERS[b]), arrow);
      pair.addEventListener('click', () => {
        el('bgStatsPlayer').value = PLAYERS[a];
        updateStatsOpponent();
        el('bgStatsOpponent').value = PLAYERS[b];
        renderStats();
        showView('Stats', true);
      });
      return pair;
    }));
    const history = results.filter(entry => !entry.seed);
    el('bgHistoryCount').textContent = `(${history.length})`;
    el('bgHistoryEmpty').hidden = history.length > 0;
    el('bgHistory').replaceChildren(...history.reverse().map(entry => {
      const type = GAME_TYPES[entry.points - 1] || 'Andre poeng';
      const item = node('li', `${entry.winner} +${entry.points} mot ${entry.loser} · ${type}`);
      const time = node('time', dateLabel.format(entry.at));
      time.dateTime = new Date(entry.at).toISOString();
      item.append(time);
      if (entry.rating?.kind === 'game') {
        item.append(node('span', `${entry.winner} +${ratingLabel(entry.rating.delta)} / ${entry.loser} −${ratingLabel(entry.rating.delta)} rating`, 'bg-history-rating'));
        item.append(node('small', `Før registrering: ${entry.winner} ${ratingLabel(entry.rating.winnerBefore)} · ${entry.loser} ${ratingLabel(entry.rating.loserBefore)}`, 'bg-history-rating'));
      } else {
        item.append(node('span', entry.rating?.kind === 'baseline' ? 'Med i ratingens startgrunnlag' : 'Kun poeng · uten rating', 'bg-history-rating'));
      }
      return item;
    }));
    renderStats();
  }
  async function load() {
    if (!unlocked || busy) return;
    const current = generation;
    setBusy(true);
    status('', false, 'bgResultStatus');
    status('Henter felles poeng …');
    try {
      const next = await api('GET');
      if (current !== generation) return;
      accept(next);
      pendingUndo = null;
      render();
      el('bgScoreData').hidden = false;
      el('bgRetry').hidden = true;
      status('Poengene er oppdatert.');
    } catch (error) {
      if (current !== generation) return;
      console.warn('Kunne ikke hente backgammonpoeng:', error);
      el('bgScoreData').hidden = true;
      el('bgRetry').hidden = false;
      status('Kunne ikke hente poengene. ' + error.message, true);
    } finally { if (current === generation) setBusy(false); }
  }
  async function save(method, entry, message, statusId) {
    const current = generation;
    setBusy(true);
    status('', false, 'bgStatus');
    if (statusId !== 'bgResultStatus') status('', false, 'bgResultStatus');
    status('Lagrer på serveren …', false, statusId);
    try {
      const next = await api(method, entry);
      if (current !== generation) return false;
      accept(next);
      render();
      const saved = results.find(result => result.id === entry.id);
      if (method === 'POST' && saved?.rating?.kind === 'game') {
        const { winnerBefore, loserBefore, delta } = saved.rating;
        message += `\nRating:\n${saved.winner} +${ratingLabel(delta)} · ${ratingLabel(winnerBefore)} → ${ratingLabel(winnerBefore + delta)}`
          + `\n${saved.loser} −${ratingLabel(delta)} · ${ratingLabel(loserBefore)} → ${ratingLabel(loserBefore - delta)}`;
      } else if (method === 'POST' && saved?.rating === null) {
        message += '\nRatingen er uendret.';
      }
      status(message, false, statusId);
      if (method === 'POST' && !el('bgResultPanel').hidden) dialog.scrollTop = 0;
      return true;
    } catch (error) {
      if (current !== generation) return false;
      console.warn('Kunne ikke bekrefte backgammonendringen:', error);
      status('Lagringen er ikke bekreftet. Prøv igjen; samme registrering telles ikke dobbelt. ' + error.message, true, statusId);
      return false;
    } finally { if (current === generation) setBusy(false); }
  }
  function updatePreview() {
    const value = el('bgPointsInput').value;
    const type = GAME_TYPES[Number(value) - 1];
    el('bgResultPreview').textContent = `${el('bgWinner').value} får ${value || '…'} poeng mot ${el('bgLoser').value}.`
      + (type ? ` ${type}. Rating oppdateres automatisk.` : ' Andre poeng teller ikke som et parti i statistikken og endrer ikke ratingen.');
    for (const button of dialog.querySelectorAll('[data-bg-points]')) {
      button.setAttribute('aria-pressed', String(button.dataset.bgPoints === value));
    }
  }
  function updateOpponent() {
    const winner = el('bgWinner').value, loser = el('bgLoser');
    if (loser.value === winner) loser.value = PLAYERS.find(name => name !== winner);
    for (const option of loser.options) option.disabled = option.value === winner;
    updatePreview();
  }
  function showLegacy(entries) {
    const saved = new Set(results.map(entry => entry.id));
    legacy = entries.filter(entry => !saved.has(entry.id));
    el('bgImportInfo').textContent = legacy.length ? `${legacy.length} gamle registreringer er klare til import.` : 'Ingen nye registreringer å importere.';
    el('bgImport').disabled = busy || !legacy.length;
  }
  function lockRoom(message = '') {
    generation++;
    unlocked = false;
    stopWinSound();
    if (luckFrame !== null) finishLuck();
    closeLuckPhoto();
    setBusy(false);
    dialog.classList.remove('is-unlocked');
    el('bgPinForm').hidden = false;
    el('bgScores').hidden = true;
    el('bgBack').hidden = true;
    el('bgPin').value = '';
    el('bgPin').removeAttribute('aria-invalid');
    el('bgPinError').textContent = message;
    status('', false, 'bgSessionStatus');
    el('bgLuckMeter').open = false;
    showView('Overview');
    el('bgPin').focus();
  }
  function open(nonna) {
    generation++;
    returnFocus = nonna;
    unlocked = false;
    dialog.classList.remove('is-unlocked');
    el('bgPinForm').hidden = true;
    el('bgScores').hidden = true;
    el('bgBack').hidden = true;
    el('bgLuckMeter').open = false;
    showView('Overview');
    solStopMusic();
    solStopNonnaSpeech();
    dialog.showModal();
    dialog.scrollTop = 0;
    void signIn();
  }
  document.addEventListener('click', event => {
    if (dialog.open) return;
    const nonna = event.target instanceof Element && event.target.closest('#solNonnas .nonna');
    if (!nonna || el('solMode').classList.contains('hidden')) { resetTaps(); return; }
    taps = lastNonna === nonna ? taps + 1 : 1;
    lastNonna = nonna;
    if (taps === 5) {
      resetTaps();
      event.preventDefault();
      event.stopImmediatePropagation();
      open(nonna);
    }
  }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') resetTaps(); });
  function backToOverview() {
    if (!unlocked) return;
    if (luckFrame !== null) finishLuck();
    closeLuckPhoto();
    el('bgLuckMeter').open = false;
    showView('Overview');
    el('bgTitle').focus();
  }
  el('bgBack').addEventListener('click', backToOverview);

  // Android can send Back to the modal instead of traversing browser history.
  let restoreAfterCancel = false;
  dialog.addEventListener('cancel', event => {
    if (!unlocked) return;
    event.preventDefault();
    restoreAfterCancel = !event.cancelable;
    backToOverview();
  });
  function keepRoomInHistory() {
    const { history, location } = window;
    if (history.state?.clubRoom) return;
    const base = location.pathname + location.search;
    if (location.hash) history.replaceState(history.state, '', base);
    history.pushState({ clubRoom: true, previous: history.state }, '', base + '#backgammon');
  }
  window.addEventListener('popstate', () => {
    if (!dialog.open || !unlocked || (window.location.hash && window.location.hash !== '#backgammon')) return;
    keepRoomInHistory();
    backToOverview();
  });
  el('bgClose').addEventListener('click', () => {
    restoreAfterCancel = false;
    returnFocus = null;
    exitSolMode();
    el('solHero').focus();
  });
  dialog.addEventListener('close', () => {
    if (restoreAfterCancel && unlocked) {
      restoreAfterCancel = false;
      dialog.showModal();
      backToOverview();
      return;
    }
    generation++;
    stopWinSound();
    if (luckFrame !== null) finishLuck();
    closeLuckPhoto();
    unlocked = false;
    setBusy(false);
    resetTaps();
    el('bgPin').value = '';
    el('bgScores').hidden = true;
    el('bgBack').hidden = true;
    const { history, location } = window;
    if (location.hash === '#backgammon' || history.state?.clubRoom) {
      const state = history.state?.clubRoom ? history.state.previous : history.state;
      history.replaceState(state, '', location.pathname + location.search + (location.hash === '#backgammon' ? '' : location.hash));
    }
    if (returnFocus && !el('solMode').classList.contains('hidden')) returnFocus.focus({ preventScroll: true });
  });
  async function signIn(enteredPin) {
    const current = generation, restoring = enteredPin === undefined;
    setBusy(true);
    if (restoring) status('Sjekker innlogging …', false, 'bgSessionStatus');
    else el('bgPinError').textContent = 'Kobler til poengtavlen …';
    try {
      const next = restoring ? await api('GET') : await api('POST', undefined, 'login', enteredPin);
      if (current !== generation) return;
      if (!next) { lockRoom(); return; }
      keepRoomInHistory();
      unlocked = true;
      accept(next);
      pendingUndo = null;
      render();
      dialog.classList.add('is-unlocked');
      el('bgPin').value = '';
      el('bgPinForm').hidden = true;
      el('bgScores').hidden = false;
      el('bgBack').hidden = false;
      el('bgScoreData').hidden = false;
      el('bgRetry').hidden = true;
      for (const id of ['bgSessionStatus', 'bgStatus', 'bgResultStatus', 'bgUndoStatus', 'bgImportStatus', 'bgLogoutStatus']) status('', false, id);
      try {
        const old = localStorage.getItem(LEGACY_KEY);
        showLegacy(old ? parseResults(JSON.parse(old), true) : []);
      } catch (error) {
        console.warn('Kunne ikke lese gamle lokale poeng:', error);
        showLegacy([]);
        status('Gamle lokale poeng kunne ikke leses. Ingen lokale data er endret.', true, 'bgImportStatus');
      }
      el('bgTitle').focus();
      dialog.scrollTop = 0;
    } catch (error) {
      if (current !== generation) return;
      console.warn('Kunne ikke åpne poengtavlen:', error);
      if (restoring) { lockRoom(error.message); return; }
      el('bgPinError').textContent = error.message;
      el('bgPin').setAttribute('aria-invalid', 'true');
    } finally { if (current === generation) setBusy(false); }
  }
  el('bgPinForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!busy && !unlocked) return signIn(el('bgPin').value);
  });
  el('bgLogout').addEventListener('click', async () => {
    if (!unlocked || busy) return;
    const current = generation;
    setBusy(true);
    status('Logger ut …', false, 'bgLogoutStatus');
    try {
      await api('POST', undefined, 'logout');
      if (current === generation) {
        lockRoom();
        status('Du er logget ut.', false, 'bgSessionStatus');
      }
    } catch (error) {
      if (current === generation) status('Utloggingen er ikke bekreftet. Prøv igjen. ' + error.message, true, 'bgLogoutStatus');
    } finally { if (current === generation) setBusy(false); }
  });
  el('bgPin').addEventListener('input', () => {
    el('bgPin').removeAttribute('aria-invalid');
    el('bgPinError').textContent = '';
  });
  el('bgRetry').addEventListener('click', load);
  el('bgRefresh').addEventListener('click', load);
  for (const [index, name] of Object.keys(VIEWS).entries()) {
    const tab = el('bgTab' + name);
    tab.addEventListener('click', () => showView(name));
    tab.addEventListener('keydown', event => {
      const views = Object.keys(VIEWS);
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % views.length;
      else if (event.key === 'ArrowLeft') next = (index + views.length - 1) % views.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = views.length - 1;
      else return;
      event.preventDefault();
      showView(views[next], true);
    });
  }
  el('bgNewResult').addEventListener('click', () => {
    showView('Result');
    el('bgWinner').focus();
  });
  el('bgPointsInput').addEventListener('invalid', () => {
    showView('Result');
    el('bgCustomPoints').open = true;
  });
  el('bgSoundControl').addEventListener('click', () => {
    if (retrySound) void playWinSound(prepareWinSound(retrySound));
    else stopWinSound();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopWinSound();
      if (luckFrame !== null) finishLuck();
      closeLuckPhoto();
    }
  });
  for (const id of ['bgWinner', 'bgLoser']) el(id).replaceChildren(...PLAYERS.map(name => new Option(name, name)));
  el('bgStatsPlayer').replaceChildren(...PLAYERS.map(name => new Option(name, name)));
  el('bgStatsPlayer').value = 'Ola';
  el('bgStatsPlayer').addEventListener('change', updateStatsOpponent);
  el('bgStatsOpponent').addEventListener('change', renderStats);
  updateStatsOpponent();
  el('bgLoser').value = 'Ola';
  el('bgWinner').addEventListener('change', updateOpponent);
  el('bgLoser').addEventListener('change', updatePreview);
  el('bgPointsInput').addEventListener('input', updatePreview);
  for (const button of dialog.querySelectorAll('[data-bg-points]')) {
    button.addEventListener('click', () => {
      el('bgPointsInput').value = button.dataset.bgPoints;
      updatePreview();
    });
  }
  el('bgResultForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!unlocked || busy) return;
    const winner = el('bgWinner').value, loser = el('bgLoser').value, value = el('bgPointsInput').value;
    const points = Number(value);
    if (!PLAYERS.includes(winner) || !PLAYERS.includes(loser) || winner === loser
        || !/^\d+$/.test(value) || !Number.isSafeInteger(points) || points < 1) {
      status('Velg to forskjellige spillere og et positivt heltall som poeng.', true, 'bgResultStatus');
      return;
    }
    if (!pendingResult || pendingResult.winner !== winner || pendingResult.loser !== loser
        || pendingResult.points !== points) {
      pendingResult = { id: crypto.randomUUID(), winner, loser, points };
    }
    const entry = pendingResult;
    stopWinSound();
    const sound = prepareWinSound();
    if (await save('POST', entry, `Lagret: ${winner} +${points} poeng mot ${loser}.`, 'bgResultStatus')) {
      pendingResult = null;
      el('bgPointsInput').value = '1';
      updatePreview();
      if (sound && winSound === sound && dialog.open && !document.hidden
          && results.some(result => result.id === entry.id)) {
        sound.clip = nextWinClip(winner);
        void playWinSound(sound);
      } else if (sound && winSound === sound) stopWinSound();
    } else if (sound && winSound === sound) {
      stopWinSound();
    }
  });
  el('bgUndo').addEventListener('click', async () => {
    if (!unlocked || busy) return;
    stopWinSound();
    pendingUndo = pendingUndo || results.filter(entry => !entry.seed).at(-1);
    if (!pendingUndo) return;
    if (await save('DELETE', { id: pendingUndo.id }, `Angret: ${pendingUndo.winner} +${pendingUndo.points} mot ${pendingUndo.loser}.`, 'bgUndoStatus')) {
      pendingUndo = null;
    }
  });
  el('bgImportFile').addEventListener('change', async () => {
    const file = el('bgImportFile').files[0];
    if (!file) return;
    const current = generation;
    setBusy(true);
    try {
      if (file.size > 1000000) throw new Error('Filen er for stor.');
      const imported = parseResults(JSON.parse(await file.text()), true);
      if (current !== generation) return;
      showLegacy(imported);
      status('', false, 'bgImportStatus');
    } catch (error) {
      if (current !== generation) return;
      showLegacy([]);
      status('Sikkerhetskopien kunne ikke leses. ' + error.message, true, 'bgImportStatus');
    } finally { if (current === generation) setBusy(false); }
  });
  el('bgImport').addEventListener('click', async () => {
    if (!unlocked || busy || !legacy.length) return;
    stopWinSound();
    const current = generation;
    setBusy(true);
    status('', false, 'bgStatus');
    status('', false, 'bgResultStatus');
    let count = 0;
    const total = legacy.length;
    try {
      while (legacy.length) {
        const next = await api('POST', legacy[0]);
        if (current !== generation) return;
        accept(next);
        legacy.shift();
        render();
        status(`Importert ${++count} av ${total}.`, false, 'bgImportStatus');
      }
      status('Import fullført. De gamle lokale dataene er beholdt.', false, 'bgImportStatus');
      showLegacy([]);
    } catch (error) {
      if (current !== generation) return;
      console.warn('Import av gamle poeng stoppet:', error);
      showLegacy(legacy);
      status(`Import stoppet etter ${count} registreringer. Prøv igjen; allerede importerte resultater telles ikke dobbelt. ${error.message}`, true, 'bgImportStatus');
    } finally { if (current === generation) setBusy(false); }
  });
  updateOpponent();
  function syncDirectLink() {
    if (window.location.hash === '#backgammon') {
      if (!dialog.open) open(null);
    } else if (dialog.open && !returnFocus) {
      dialog.close();
    }
  }
  window.addEventListener('hashchange', syncDirectLink);
  syncDirectLink();
})();
