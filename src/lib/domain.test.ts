import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeVideoId,
  formatSecondsHMS,
  parseTimeInput,
  parseIsoDuration,
  normalizeLabel,
  validateTimestampRange,
  calculateWeightedProgress,
  classifyTargetDuration,
  isTimestampOutOfRange,
  shouldAutoCompleteTimestamp,
  buildDailyActivitySeries,
} from './domain.ts';

test('extractYouTubeVideoId handles standard, short, embed, and invalid URLs', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=42'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://m.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYouTubeVideoId('javascript:alert(1)'), null);
  assert.equal(extractYouTubeVideoId(''), null);
});

test('formatSecondsHMS and parseTimeInput round-trip reliably', () => {
  assert.equal(formatSecondsHMS(0), '00:00:00');
  assert.equal(formatSecondsHMS(125), '00:02:05');
  assert.equal(formatSecondsHMS(3723), '01:02:03');
  assert.equal(parseTimeInput('02:05'), 125);
  assert.equal(parseTimeInput('01:02:03'), 3723);
  assert.equal(parseTimeInput('90'), 90);
  assert.equal(parseTimeInput('01:99'), null);
  assert.equal(parseTimeInput('-5'), null);
});

test('parseIsoDuration parses ISO 8601 YouTube durations', () => {
  assert.equal(parseIsoDuration('PT1H2M30S'), 3750);
  assert.equal(parseIsoDuration('PT15M'), 900);
  assert.equal(parseIsoDuration('PT45S'), 45);
  assert.equal(parseIsoDuration('INVALID'), 0);
});

test('normalizeLabel collapses whitespace and lowercases', () => {
  assert.equal(normalizeLabel('  HTML   5  '), normalizeLabel('html 5'));
  assert.equal(normalizeLabel('React'), 'react');
});

test('validateTimestampRange enforces bounds', () => {
  assert.equal(validateTimestampRange(0, 60, 120).valid, true);
  assert.equal(validateTimestampRange(-1, 60, 120).valid, false);
  assert.equal(validateTimestampRange(60, 60, 120).valid, false);
  assert.equal(validateTimestampRange(60, 150, 120).valid, false);
});

test('calculateWeightedProgress weights by duration, not count', () => {
  const pct = calculateWeightedProgress([
    { startSeconds: 0, endSeconds: 100, status: 'completed' },
    { startSeconds: 100, endSeconds: 400, status: 'not_started' },
  ]);
  assert.equal(pct, 25);
});

test('classifyTargetDuration maps hour bands accurately', () => {
  assert.equal(classifyTargetDuration(180).label, 'Light Study');
  assert.equal(classifyTargetDuration(300).label, 'Balanced Study');
  assert.equal(classifyTargetDuration(420).label, 'Intensive Study');
  assert.equal(classifyTargetDuration(600).label, 'Extended Study');
  assert.equal(classifyTargetDuration(800).label, 'Overload Warning');
  assert.equal(classifyTargetDuration(800).severity, 'warning');
});

test('isTimestampOutOfRange flags timestamps exceeding shorter duration', () => {
  assert.equal(isTimestampOutOfRange(300, 200), true);
  assert.equal(isTimestampOutOfRange(200, 200), false);
  assert.equal(isTimestampOutOfRange(200, 0), false);
});

test('shouldAutoCompleteTimestamp rejects seeks past end time', () => {
  assert.equal(
    shouldAutoCompleteTimestamp({
      previousTime: 118,
      currentTime: 120,
      endTime: 120,
      isPlaying: true,
      wasSeeked: false,
      currentStatus: 'in_progress',
    }),
    true
  );
  assert.equal(
    shouldAutoCompleteTimestamp({
      previousTime: 10,
      currentTime: 150,
      endTime: 120,
      isPlaying: true,
      wasSeeked: false,
      currentStatus: 'in_progress',
    }),
    false
  );
  assert.equal(
    shouldAutoCompleteTimestamp({
      previousTime: 118,
      currentTime: 120,
      endTime: 120,
      isPlaying: false,
      wasSeeked: false,
      currentStatus: 'in_progress',
    }),
    false
  );
});

test('buildDailyActivitySeries preserves empty dates and sums duplicates', () => {
  const series = buildDailyActivitySeries(
    [
      { activityDate: '2026-12-01', watchedSeconds: 120, completedTimestampsCount: 1 },
      { activityDate: '2026-12-01', watchedSeconds: 180, completedTimestampsCount: 2 },
    ],
    ['2026-12-01', '2026-12-02']
  );
  assert.equal(series.length, 2);
  assert.equal(series[0].watchedSeconds, 300);
  assert.equal(series[0].watchedMinutes, 5);
  assert.equal(series[0].completedTimestamps, 3);
  assert.equal(series[1].watchedSeconds, 0);
});
