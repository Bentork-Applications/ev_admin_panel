import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getLocalDateString,
  getLocalTimeString,
  isScheduleToday,
  isScheduleDueOrPassed,
  isScheduleFuture,
  computeRoundStatus,
  getRoundStatusBadge,
  computeSequentialActivityStatus,
  formatScheduleDisplay,
  formatFollowUpDate,
  formatFollowUpTime
} from '../../../src/utils/sequentialScheduleUtils.js';

describe('sequentialScheduleUtils - 5-Round Follow-Up Scheduling & Status Engine', () => {
  it('formats local date string as YYYY-MM-DD', () => {
    const fixed = new Date(2026, 10, 15); // Nov 15, 2026
    assert.strictEqual(getLocalDateString(fixed), '2026-11-15');
  });

  it('formats local time string as HH:MM with 2-digit padding', () => {
    const fixed = new Date(2026, 10, 15, 9, 5); // 09:05
    assert.strictEqual(getLocalTimeString(fixed), '09:05');
  });

  it('correctly determines if schedule date is today', () => {
    const today = getLocalDateString(new Date());
    assert.strictEqual(isScheduleToday(today), true);
    assert.strictEqual(isScheduleToday('2020-01-01'), false);
    assert.strictEqual(isScheduleToday(null), false);
    assert.strictEqual(isScheduleToday(''), false);
  });

  it('correctly determines if schedule is due or passed', () => {
    assert.strictEqual(isScheduleDueOrPassed('2020-01-01', '10:00'), true);
    assert.strictEqual(isScheduleDueOrPassed('2099-01-01', '10:00'), false);
    assert.strictEqual(isScheduleDueOrPassed(null), true);
  });

  it('correctly determines if schedule is in the future', () => {
    assert.strictEqual(isScheduleFuture('2099-01-01', '10:00'), true);
    assert.strictEqual(isScheduleFuture('2020-01-01', '10:00'), false);
    assert.strictEqual(isScheduleFuture(null), false);
  });

  describe('computeRoundStatus', () => {
    it('returns "Completed" when round status is COMPLETED', () => {
      const res = computeRoundStatus({ status: 'COMPLETED' }, true);
      assert.strictEqual(res, 'Completed');
    });

    it('returns "Not Scheduled" when plannedDate is missing', () => {
      const res = computeRoundStatus({ status: 'READY', plannedDate: null }, true);
      assert.strictEqual(res, 'Not Scheduled');
    });

    it('returns "Pending" when previous round is not completed', () => {
      const res = computeRoundStatus({ status: 'WAITING', plannedDate: '2099-01-01' }, false);
      assert.strictEqual(res, 'Pending');
    });

    it('returns "Overdue" when planned date/time is in the past and previous round was completed', () => {
      const res = computeRoundStatus({ status: 'SCHEDULED', plannedDate: '2020-01-01', plannedTime: '10:00' }, true);
      assert.strictEqual(res, 'Overdue');
    });

    it('returns "Scheduled" when planned date/time is in the future and previous round was completed', () => {
      const res = computeRoundStatus({ status: 'SCHEDULED', plannedDate: '2099-01-01', plannedTime: '10:00' }, true);
      assert.strictEqual(res, 'Scheduled');
    });
  });

  describe('getRoundStatusBadge', () => {
    it('returns correct styling for all standard statuses', () => {
      const completed = getRoundStatusBadge('Completed');
      assert.strictEqual(completed.label, 'Completed');
      assert.strictEqual(completed.bg, '#DCFCE7');

      const overdue = getRoundStatusBadge('Overdue');
      assert.strictEqual(overdue.label, 'Overdue');
      assert.strictEqual(overdue.bg, '#FEE2E2');

      const pending = getRoundStatusBadge('Pending');
      assert.strictEqual(pending.label, 'Pending');

      const scheduled = getRoundStatusBadge('Scheduled');
      assert.strictEqual(scheduled.label, 'Scheduled');

      const notScheduled = getRoundStatusBadge('Not Scheduled');
      assert.strictEqual(notScheduled.label, 'Not Scheduled');
    });
  });

  describe('computeSequentialActivityStatus', () => {
    it('returns "Waiting" when previous round not completed', () => {
      assert.strictEqual(computeSequentialActivityStatus({ plannedDate: '2099-01-01' }, false), 'Waiting');
    });

    it('returns "Due Today" when plannedDate is today', () => {
      const today = getLocalDateString();
      assert.strictEqual(computeSequentialActivityStatus({ plannedDate: today }, true), 'Due Today');
    });

    it('returns "Completed" when status is COMPLETED', () => {
      assert.strictEqual(computeSequentialActivityStatus({ status: 'COMPLETED' }, true), 'Completed');
    });
  });

  describe('formatFollowUpDate & formatFollowUpTime', () => {
    it('returns "Not Scheduled" for falsy date/time values', () => {
      assert.strictEqual(formatFollowUpDate(null), 'Not Scheduled');
      assert.strictEqual(formatFollowUpDate(''), 'Not Scheduled');
      assert.strictEqual(formatFollowUpTime(null), 'Not Scheduled');
      assert.strictEqual(formatFollowUpTime(''), 'Not Scheduled');
    });

    it('correctly formats date strings', () => {
      const formatted = formatFollowUpDate('2026-11-20');
      assert.ok(formatted.includes('2026') && formatted.includes('20'));
    });

    it('correctly formats 24-hour time to 12-hour format', () => {
      const t1 = formatFollowUpTime('14:30');
      assert.ok(t1.includes('2:30') && t1.includes('PM'));

      const t2 = formatFollowUpTime('09:15');
      assert.ok(t2.includes('9:15') && t2.includes('AM'));
    });

    it('formats composite schedule display string', () => {
      const display = formatScheduleDisplay('2026-11-20', '15:00');
      assert.ok(display.includes('2026') && display.includes('3:00'));
    });
  });
});

