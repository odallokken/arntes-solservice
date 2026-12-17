'use strict';

// Retained from Solmelding: NOAA's iterated solar-event calculation.
const D2R = Math.PI / 180;

function toJulianDay(y, mo, d) {
  if (mo <= 2) { y -= 1; mo += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (mo + 1))
    + d + 0.5 + B - 1524.5;
}

function solarParams(jd) {
  const jc = (jd - 2451545.0) / 36525.0;
  const gml = ((280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360 + 360) % 360;
  const gma = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);
  const eoe = 0.016708634 - jc * (0.000042037 + 0.0000001267 * jc);
  const eqc = Math.sin(gma * D2R) * (1.914602 - jc * (0.004817 + 0.000014 * jc))
    + Math.sin(2 * gma * D2R) * (0.019993 - 0.000101 * jc)
    + Math.sin(3 * gma * D2R) * 0.000289;
  const stl = gml + eqc;
  const omega = 125.04 - 1934.136 * jc;
  const sal = stl - 0.00569 - 0.00478 * Math.sin(omega * D2R);
  const moe = 23 + (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) / 60;
  const oc = moe + 0.00256 * Math.cos(omega * D2R);
  const decl = Math.asin(Math.sin(oc * D2R) * Math.sin(sal * D2R)) / D2R;
  const y2 = Math.pow(Math.tan(oc * D2R / 2), 2);
  const eqtime = (4 / D2R) * (
    y2 * Math.sin(2 * gml * D2R)
    - 2 * eoe * Math.sin(gma * D2R)
    + 4 * eoe * y2 * Math.sin(gma * D2R) * Math.cos(2 * gml * D2R)
    - 0.5 * y2 * y2 * Math.sin(4 * gml * D2R)
    - 1.25 * eoe * eoe * Math.sin(2 * gma * D2R)
  );
  return { decl, eqtime };
}

function noaaSolar(year, month, day, lat, lng) {
  const jd0 = toJulianDay(year, month, day);
  function hourAngle(zenithDeg, decl) {
    const cosHA = Math.cos(zenithDeg * D2R) / (Math.cos(lat * D2R) * Math.cos(decl * D2R))
      - Math.tan(lat * D2R) * Math.tan(decl * D2R);
    if (cosHA > 1) return { type: 'polar_night' };
    if (cosHA < -1) return { type: 'midnight_sun' };
    return Math.acos(cosHA) / D2R;
  }
  function solveEvent(zenithDeg, sign) {
    let p = solarParams(jd0);
    let minutes = 720 - 4 * lng - p.eqtime;
    for (let i = 0; i < 3; i++) {
      const ha = hourAngle(zenithDeg, p.decl);
      if (typeof ha === 'object') return ha;
      minutes = 720 - 4 * lng - p.eqtime + sign * ha * 4;
      p = solarParams(jd0 + (minutes - 720) / 1440);
    }
    const ha = hourAngle(zenithDeg, p.decl);
    if (typeof ha === 'object') return ha;
    return 720 - 4 * lng - p.eqtime + sign * ha * 4;
  }
  const riseMin = solveEvent(90.833, -1);
  const setMin = solveEvent(90.833, +1);
  const polar = typeof riseMin === 'object' ? riseMin : typeof setMin === 'object' ? setMin : null;
  if (polar) {
    return {
      type: polar.type, sunrise: null, sunset: null, dawn: null, dusk: null, noon: null,
      daylightMs: polar.type === 'midnight_sun' ? 86400000 : 0,
    };
  }
  const dawnRaw = solveEvent(96, -1);
  const duskRaw = solveEvent(96, 1);
  let pn = solarParams(jd0);
  let noonMin = 720 - 4 * lng - pn.eqtime;
  pn = solarParams(jd0 + (noonMin - 720) / 1440);
  noonMin = 720 - 4 * lng - pn.eqtime;
  const baseUTC = Date.UTC(year, month - 1, day);
  const toDate = minutes => typeof minutes === 'number'
    ? new Date(baseUTC + minutes * 60000) : null;
  return {
    type: 'normal', sunrise: toDate(riseMin), sunset: toDate(setMin), noon: toDate(noonMin),
    dawn: toDate(dawnRaw), dusk: toDate(duskRaw), daylightMs: (setMin - riseMin) * 60000,
  };
}
