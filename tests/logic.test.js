'use strict';
/* Run with: npm test   (Node's built-in runner, nothing to install) */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../extension/lib/logic.js');

/* ---- Attendance: every row below is taken from ViBoot's own screenshot
 *      of the VTOP Attendance page. The expected alerts are the exact
 *      numbers ViBoot showed, so this pins our formulas to real output. */
test('attendance: theory 10/11 -> only 2 can be skipped', () => {
  const r = L.attendanceAlert(10, 11, 'Embedded Theory');
  assert.equal(r.percent, 91);
  assert.equal(r.skippable, 2);
  assert.match(r.message, /Only 2 class\(es\) can be skipped/);
});

test('attendance: embedded lab 44/50 -> only 4 labs can be skipped', () => {
  const r = L.attendanceAlert(44, 50, 'Embedded Lab');
  assert.equal(r.percent, 88);
  assert.equal(r.skippable, 4);
});

test('attendance: theory 36/36 -> only 12 can be skipped', () => {
  assert.equal(L.attendanceAlert(36, 36, 'Theory Only').skippable, 12);
});

test('attendance: lab only 20/24 -> only 1 lab can be skipped', () => {
  assert.equal(L.attendanceAlert(20, 24, 'Lab Only').skippable, 1);
});

test('attendance: lab only 16/18 -> only 1 lab can be skipped', () => {
  assert.equal(L.attendanceAlert(16, 18, 'Lab Only').skippable, 1);
});

test('attendance: theory 36/47 -> only 1 can be skipped', () => {
  assert.equal(L.attendanceAlert(36, 47, 'Theory Only').skippable, 1);
});

test('attendance: soft skill 23/34 (68%) -> 10 classes should be attended', () => {
  const r = L.attendanceAlert(23, 34, 'Soft Skill');
  assert.equal(r.percent, 68);
  assert.equal(r.level, 'danger');
  assert.match(r.message, /^10 class\(es\) should be attended$/);
});

test('attendance: edge cases', () => {
  assert.equal(L.attendanceAlert(0, 0, 'Theory Only').ok, false);
  assert.equal(L.attendanceAlert('x', 10, '').ok, false);
  const atLimit = L.attendanceAlert(3, 4, 'Theory Only'); // exactly 75%
  assert.equal(atLimit.skippable, 0);
  assert.equal(atLimit.level, 'warning');
  // attending the 10 required classes lands exactly on 75% ('at the limit')…
  const at75 = L.attendanceAlert(23 + 10, 34 + 10, 'Soft Skill');
  assert.equal(at75.percent, 75);
  assert.equal(at75.level, 'warning');
  // …and attending a few more puts the student back in the safe zone
  const after = L.attendanceAlert(23 + 16, 34 + 16, 'Soft Skill');
  assert.equal(after.level, 'safe');
});

/* ---- Marks: numbers from ViBoot's Marks View screenshots. */
test('marks: theory with 60/60 continuous -> need 40/100 in FAT', () => {
  const rows = [
    { title: 'CAT-I', max: 30, weightagePct: 15, status: 'Present', scored: 30, weightageMark: 15 },
    { title: 'CAT-II', max: 50, weightagePct: 15, status: 'Present', scored: 50, weightageMark: 15 },
    { title: 'DA-I', max: 10, weightagePct: 10, status: 'Present', scored: 10, weightageMark: 10 },
    { title: 'Quiz-I', max: 10, weightagePct: 10, status: 'Present', scored: 10, weightageMark: 10 },
    { title: 'Quiz-II', max: 10, weightagePct: 10, status: 'Present', scored: 10, weightageMark: 10 }
  ];
  const r = L.summariseMarks(rows, 'Theory Only');
  assert.equal(r.totals.max, 110);
  assert.equal(r.totals.weightagePct, 60);
  assert.equal(r.totals.weightageMark, 60);
  assert.equal(r.remainingWeightage, 40);
  assert.match(r.banner.text, /only 40 marks out of 100 in FAT/);
  assert.equal(r.banner.level, 'safe');
});

test('marks: lab component at 44 weightage -> minimum 6 more needed', () => {
  const rows = [
    { title: 'Assessment-1', max: 10, weightagePct: 10, status: 'Present', scored: 8.5, weightageMark: 8.5 },
    { title: 'Assessment-3', max: 10, weightagePct: 10, status: 'Present', scored: 9, weightageMark: 9 },
    { title: 'Assessment-4', max: 10, weightagePct: 10, status: 'Present', scored: 9, weightageMark: 9 },
    { title: 'Assessment-5', max: 20, weightagePct: 20, status: 'Present', scored: 17.5, weightageMark: 17.5 },
    { title: 'Model Exam', max: 20, weightagePct: 10, status: '', scored: '', weightageMark: '' }
  ];
  const r = L.summariseMarks(rows, 'Lab Only');
  assert.equal(r.totals.weightageMark, 44);
  assert.match(r.banner.text, /clear this component is : 6/);
});

test('marks: absent rows do not count as scored', () => {
  const rows = [
    { title: 'CAT-I', max: 30, weightagePct: 15, status: 'Absent', scored: '', weightageMark: '' },
    { title: 'Quiz', max: 10, weightagePct: 10, status: 'Present', scored: 8, weightageMark: 8 }
  ];
  const r = L.summariseMarks(rows, 'Theory Only');
  assert.equal(r.totals.weightageMark, 8);
  assert.equal(r.totals.weightagePct, 25);
});

test('marks: hopeless theory component is flagged', () => {
  // scored 0/60 continuous, only 40 weightage (FAT) remains -> impossible
  const rows = [{ title: 'CAT-I', max: 30, weightagePct: 60, status: 'Present', scored: 0, weightageMark: 0 }];
  const r = L.summariseMarks(rows, 'Embedded Theory');
  assert.equal(r.banner.level, 'danger');
  assert.match(r.banner.text, /cannot clear/);
});

/* ---- Dates */
test('dates: parses VTOP formats', () => {
  assert.equal(L.formatDate(L.parseDateFlexible('03-Nov-2022')), '03-Nov-2022');
  assert.equal(L.formatDate(L.parseDateFlexible('3/11/2022')), '03-Nov-2022');
  assert.equal(L.formatDate(L.parseDateFlexible('2022-11-03')), '03-Nov-2022');
  assert.equal(L.formatDate(L.parseDateFlexible('Nov 3, 2022')), '03-Nov-2022');
  assert.equal(L.parseDateFlexible('31-Feb-2022'), null);
  assert.equal(L.parseDateFlexible('not a date'), null);
});

test('dates: daysUntil and upcoming due', () => {
  const now = new Date(2022, 9, 26); // 26-Oct-2022
  assert.equal(L.daysUntil(L.parseDateFlexible('03-Nov-2022'), now), 8);
  assert.equal(L.daysUntil(L.parseDateFlexible('30-Oct-2022'), now), 4);
  const due = L.findUpcomingDue(
    [L.parseDateFlexible('01-Oct-2022'), L.parseDateFlexible('18-Nov-2022'), L.parseDateFlexible('11-Nov-2022')], now);
  assert.equal(L.formatDate(due), '11-Nov-2022');
  assert.equal(L.findUpcomingDue([L.parseDateFlexible('01-Oct-2022')], now), null);
});

test('dates: parses dotted dd.mm.yyyy (new VTOP academic calendar)', () => {
  assert.equal(L.formatDate(L.parseDateFlexible('05.10.2026')), '05-Oct-2026');
  assert.equal(L.formatDate(L.parseDateFlexible('24.01.2027')), '24-Jan-2027');
  assert.equal(L.parseDateFlexible('32.13.2027'), null);
});

test('dates: extractDateRanges handles calendar rows', () => {
  const one = L.extractDateRanges('05.10.2026 & 06.10.2026');
  assert.equal(one.length, 1);
  assert.equal(L.formatDate(one[0].start), '05-Oct-2026');
  assert.equal(L.formatDate(one[0].end), '06-Oct-2026');

  const range = L.extractDateRanges('02.12.2026 to 04.12.2026');
  assert.equal(range.length, 1);
  assert.equal(L.formatDate(range[0].end), '04-Dec-2026');

  const single = L.extractDateRanges('26.01.2027');
  assert.equal(single.length, 1);
  assert.equal(L.formatDate(single[0].start), L.formatDate(single[0].end));

  const two = L.extractDateRanges('10.03.2027 Ramzan. 22.03.2027 Holi');
  assert.equal(two.length, 2);
});

test('dates: extractDueDates prefers dates near due keywords', () => {
  const text = 'Semester begins 01-Aug-2022. Digital Assignment due date: 05-Nov-2022 (10 days left). Exam on 20-Nov-2022.';
  const dates = L.extractDueDates(text);
  assert.equal(dates.length, 1);
  assert.equal(L.formatDate(dates[0]), '05-Nov-2022');
});

/* ---- Filenames */
test('filenames: sanitised, extension kept, duplicates numbered', () => {
  assert.equal(
    L.materialFilename('Loops: Basics?', 'Reference Material I', 'https://vtop.vit.ac.in/files/mat.pdf'),
    'Loops- Basics- - Reference Material I.pdf');
  assert.equal(L.materialFilename('Loops', 'Reference Material I', 'x.pdf', 1),
    'Loops - Reference Material I (2).pdf');
  assert.equal(L.sanitizeFilename('a/b*c', 'x'), 'a-b-c');
});
