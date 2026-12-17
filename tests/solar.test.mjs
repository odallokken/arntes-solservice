import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({});
vm.runInContext(await readFile(new URL('../solar.js', import.meta.url), 'utf8'), context);
const solar = (...args) => vm.runInContext(`noaaSolar(${args.join(',')})`, context);

// UTC fixtures from the original Solmelding NOAA calculator.
for (const [month, day, sunrise, sunset] of [
  [6, 21, '2026-06-21T01:53:43.202Z', '2026-06-21T20:43:53.372Z'],
  [12, 21, '2026-12-21T08:18:06.138Z', '2026-12-21T14:11:59.655Z'],
  [3, 20, '2026-03-20T05:18:55.118Z', '2026-03-20T17:31:19.952Z'],
]) {
  test(`retains Oslo sunrise and sunset on 2026-${month}-${day}`, () => {
    const data = solar(2026, month, day, 59.9139, 10.7522);
    assert.equal(data.type, 'normal');
    assert.equal(data.sunrise.toISOString(), sunrise);
    assert.equal(data.sunset.toISOString(), sunset);
    assert.ok(Math.abs(data.daylightMs - (Date.parse(sunset) - Date.parse(sunrise))) < 1);
    assert.ok(data.sunrise < data.noon && data.noon < data.sunset);
  });
}

test('midnight sun has 24 hours daylight and no invented rise or set time', () => {
  const data = solar(2026, 6, 21, 69.6492, 18.9553);
  assert.equal(data.type, 'midnight_sun');
  assert.equal(data.daylightMs, 86400000);
  assert.equal(data.sunrise, null);
  assert.equal(data.sunset, null);
});

test('polar night has zero daylight and no invented rise or set time', () => {
  const data = solar(2026, 12, 21, 69.6492, 18.9553);
  assert.equal(data.type, 'polar_night');
  assert.equal(data.daylightMs, 0);
  assert.equal(data.sunrise, null);
  assert.equal(data.sunset, null);
});

test('leap day returns finite events for the selected calendar day', () => {
  const data = solar(2028, 2, 29, 59.9139, 10.7522);
  assert.equal(data.type, 'normal');
  assert.equal(data.sunrise.toISOString().slice(0, 10), '2028-02-29');
  assert.ok(Number.isFinite(data.daylightMs) && data.daylightMs > 0);
});
