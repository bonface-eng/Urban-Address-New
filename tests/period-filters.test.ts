import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFilterSearchParams,
  formatActiveFilterSummary,
  getPeriodBounds,
  matchesPeriod,
  matchesStation,
  parsePeriodParam,
  parseStationParam,
} from '../src/lib/period-filters.ts';

test('TODAY uses Africa/Nairobi midnight (UTC+03:00)', () => {
  // 2026-12-19 00:05 EAT == 2026-12-18 21:05 UTC
  const now = Date.parse('2026-12-18T21:05:00.000Z');
  const bounds = getPeriodBounds('TODAY', now);
  assert.equal(bounds.startDate, '2026-12-19');
  assert.equal(bounds.endDate, '2026-12-19');
  assert.equal(bounds.startIso, '2026-12-18T21:00:00.000Z');
  assert.equal(bounds.endIso, '2026-12-19T20:59:59.999Z');

  // 1ms before Nairobi midnight belongs to yesterday, not today.
  assert.equal(matchesPeriod('2026-12-18T20:59:59.999Z', bounds), false);
  // Exact Nairobi midnight belongs to today.
  assert.equal(matchesPeriod('2026-12-18T21:00:00.000Z', bounds), true);
  // End of Nairobi day belongs to today.
  assert.equal(matchesPeriod('2026-12-19T20:59:59.999Z', bounds), true);
  // Next day Nairobi midnight does not belong to today.
  assert.equal(matchesPeriod('2026-12-19T21:00:00.000Z', bounds), false);
});

test('YESTERDAY matches previous Nairobi calendar day exactly', () => {
  // 2026-12-19 00:05 EAT
  const now = Date.parse('2026-12-18T21:05:00.000Z');
  const bounds = getPeriodBounds('YESTERDAY', now);
  assert.equal(bounds.startDate, '2026-12-18');
  assert.equal(bounds.endDate, '2026-12-18');
  assert.equal(bounds.startIso, '2026-12-17T21:00:00.000Z');
  assert.equal(bounds.endIso, '2026-12-18T20:59:59.999Z');
  assert.equal(matchesPeriod('2026-12-18T20:59:59.999Z', bounds), true);
  assert.equal(matchesPeriod('2026-12-18T21:00:00.000Z', bounds), false);
});

test('THIS_WEEK starts on Monday in Africa/Nairobi even on Sunday', () => {
  // 2026-12-20 is a Sunday in Nairobi; UTC is still Saturday 22:00Z!
  const sundayNairobi = Date.parse('2026-12-19T22:00:00.000Z'); // 2026-12-20 01:00 EAT (Sunday)
  const bounds = getPeriodBounds('THIS_WEEK', sundayNairobi);
  assert.equal(bounds.startDate, '2026-12-14'); // Monday 2026-12-14
  assert.equal(bounds.endDate, '2026-12-20'); // Sunday 2026-12-20
  assert.equal(bounds.startIso, '2026-12-13T21:00:00.000Z');
  assert.equal(matchesPeriod('2026-12-13T20:59:59.999Z', bounds), false);
  assert.equal(matchesPeriod('2026-12-13T21:00:00.000Z', bounds), true);

  // On Monday 2026-12-21 00:00 EAT, week rolls over to 2026-12-21
  const mondayNairobi = Date.parse('2026-12-20T21:00:00.000Z');
  const nextBounds = getPeriodBounds('THIS_WEEK', mondayNairobi);
  assert.equal(nextBounds.startDate, '2026-12-21');
  assert.equal(nextBounds.endDate, '2026-12-21');
});

test('THIS_MONTH starts on day 1 in Africa/Nairobi including year rollover', () => {
  // 2027-01-01 00:30 EAT == 2026-12-31 21:30 UTC
  const jan1Nairobi = Date.parse('2026-12-31T21:30:00.000Z');
  const bounds = getPeriodBounds('THIS_MONTH', jan1Nairobi);
  assert.equal(bounds.startDate, '2027-01-01');
  assert.equal(bounds.endDate, '2027-01-01');
  assert.equal(bounds.startIso, '2026-12-31T21:00:00.000Z');
  assert.equal(matchesPeriod('2026-12-31T20:59:59.999Z', bounds), false);
  assert.equal(matchesPeriod('2026-12-31T21:00:00.000Z', bounds), true);
});

test('ALL_TIME has null bounds and matches any timestamp', () => {
  const bounds = getPeriodBounds('ALL_TIME');
  assert.equal(bounds.startMs, null);
  assert.equal(bounds.endMs, null);
  assert.equal(matchesPeriod('2020-01-01T00:00:00.000Z', bounds), true);
  assert.equal(matchesPeriod(null, bounds), true);
});

test('URL param parsing and building preserve defaults and unrelated params', () => {
  assert.equal(parsePeriodParam('this-week'), 'THIS_WEEK');
  assert.equal(parsePeriodParam('THIS_MONTH'), 'THIS_MONTH');
  assert.equal(parsePeriodParam('unknown', 'THIS_MONTH'), 'THIS_MONTH');
  assert.equal(parseStationParam('carwash'), 'CARWASH');
  assert.equal(parseStationParam('car-wash'), 'CARWASH');
  assert.equal(parseStationParam('retail'), 'STORE');
  assert.equal(parseStationParam('invalid'), 'ALL');

  const qs = buildFilterSearchParams('q=john&page=2', { period: 'THIS_WEEK', station: 'CARWASH' });
  assert.equal(qs, '?q=john&page=2&period=this-week&station=carwash');
  assert.equal(formatActiveFilterSummary('THIS_WEEK', 'CARWASH'), 'This Week · Car Wash');
  assert.equal(formatActiveFilterSummary('TODAY', 'ALL'), 'Today');
});

test('matchesStation filters single units and assigned_units arrays', () => {
  assert.equal(matchesStation('LOUNGE', 'ALL'), true);
  assert.equal(matchesStation('LOUNGE', 'LOUNGE'), true);
  assert.equal(matchesStation('AUTO_ACCESSORIES', 'STORE'), true);
  assert.equal(matchesStation('CARWASH', 'STORE'), false);
  assert.equal(matchesStation(['LOUNGE', 'CARWASH'], 'CARWASH'), true);
  assert.equal(matchesStation(['LOUNGE'], 'CARWASH'), false);
  assert.equal(matchesStation(null, 'LOUNGE'), false);
});
