const BREAK_DURATION = 15;
const BREAK_INTERVAL = 90;
const DEFAULT_START_HOUR = 9;

const priorityOrder = {
  urgent: 1,
  high: 2,
  medium: 3,
  low: 4,
};
const MINUTE_MS = 60 * 1000;

const zonedDateTimeToUtc = (year, month, day, hour, minute, timeZone) => {
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  let guess = targetUtc;

  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );

    const representedUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
    );

    guess += targetUtc - representedUtc;
  }

  return new Date(guess);
};

const getLocalDateParts = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
};

const addCalendarDays = (year, month, day, days) => {
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
};

const getWeekday = (year, month, day) =>
  new Date(Date.UTC(year, month - 1, day)).getUTCDay();

const overlaps = (start, end, interval) =>
  start < interval.end && end > interval.start;

export const scheduleTasks = ({
  tasks,
  durationDays,
  dailyAvailableMinutes,
  workingDays,
  timezone = "Asia/Kolkata",
  reservedIntervals = [],
}) => {
  try {
    // 1. Validate input.
    if (
      !Array.isArray(tasks) ||
      !Number.isInteger(durationDays) ||
      durationDays < 1 ||
      !Number.isInteger(dailyAvailableMinutes) ||
      dailyAvailableMinutes < 1 ||
      !Array.isArray(workingDays) ||
      workingDays.length === 0 ||
      !Array.isArray(reservedIntervals)
    ) {
      throw new Error("Invalid scheduling input");
    }

    new Intl.DateTimeFormat("en-US", { timeZone: timezone });

    for (const day of workingDays) {
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        throw new Error("Invalid working day");
      }
    }

    for (const task of tasks) {
      if (
        !Number.isInteger(task.estimatedDuration) ||
        task.estimatedDuration <= 0 ||
        !priorityOrder[task.priority]
      ) {
        throw new Error(`Invalid task: ${task.title}`);
      }
    }

    // 2. Validate and normalize reserved intervals.
    const reservations = reservedIntervals
      .map((interval) => {
        const start = new Date(interval.start);
        const end = new Date(interval.end);

        if (
          Number.isNaN(start.getTime()) ||
          Number.isNaN(end.getTime()) ||
          start >= end
        ) {
          throw new Error("Invalid reserved time interval");
        }

        return { start, end };
      })
      .sort((a, b) => a.start - b.start);

    // Reject overlapping reservations.
    for (let i = 1; i < reservations.length; i++) {
      if (reservations[i].start < reservations[i - 1].end) {
        throw new Error("Reserved intervals cannot overlap");
      }
    }

    // 3. Sort tasks by priority.
    const sortedTasks = [...tasks].sort(
      (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority],
    );

    // 4. Get current local date.
    const now = new Date();
    const localDate = getLocalDateParts(now, timezone);

    let currentDay = 0;
    let dailyUsedMinutes = 0;
    let dailyWorkMinutes = 0;
    let continuousWorkMinutes = 0;

    const schedule = [];

    const resetDay = () => {
      currentDay++;
      dailyUsedMinutes = 0;
      dailyWorkMinutes = 0;
      continuousWorkMinutes = 0;
    };

    const getDayStart = (calendarDate) =>
      zonedDateTimeToUtc(
        calendarDate.year,
        calendarDate.month,
        calendarDate.day,
        DEFAULT_START_HOUR,
        0,
        timezone,
      );

    const getNextReservation = (start, end) =>
      reservations.find((interval) => overlaps(start, end, interval));

    // 5. Schedule tasks.
    for (let taskIndex = 0; taskIndex < sortedTasks.length; taskIndex++) {
      const task = sortedTasks[taskIndex];
      let remainingMinutes = task.estimatedDuration;

      while (remainingMinutes > 0 && currentDay < durationDays) {
        const calendarDate = addCalendarDays(
          Number(localDate.year),
          Number(localDate.month),
          Number(localDate.day),
          currentDay,
        );

        const weekday = getWeekday(
          calendarDate.year,
          calendarDate.month,
          calendarDate.day,
        );

        if (!workingDays.includes(weekday)) {
          resetDay();
          continue;
        }

        if (dailyWorkMinutes >= dailyAvailableMinutes) {
          resetDay();
          continue;
        }

        const dayStart = getDayStart(calendarDate);

        // Cursor represents the next available wall-clock time.
        let cursor = new Date(
          dayStart.getTime() + dailyUsedMinutes * MINUTE_MS,
        );

        const dayEnd = new Date(
          dayStart.getTime() + (dailyAvailableMinutes + 240) * MINUTE_MS,
        );

        // Never schedule in the past.
        if (cursor <= now) {
          const nextMinute = Math.ceil(
            (now.getTime() - dayStart.getTime()) / MINUTE_MS,
          );

          cursor = new Date(dayStart.getTime() + nextMinute * MINUTE_MS);

          dailyUsedMinutes = nextMinute;
        }

        // Skip reserved intervals that overlap the proposed cursor.
        const breakNeeded = continuousWorkMinutes >= BREAK_INTERVAL;
        const breakMinutes = breakNeeded ? BREAK_DURATION : 0;

        if (dailyWorkMinutes + breakMinutes >= dailyAvailableMinutes) {
          resetDay();
          continue;
        }

        let availableWorkMinutes = dailyAvailableMinutes - dailyWorkMinutes;

        let taskMinutes = Math.min(
          remainingMinutes,
          availableWorkMinutes,
          BREAK_INTERVAL - (breakNeeded ? 0 : continuousWorkMinutes),
        );

        if (taskMinutes <= 0) {
          resetDay();
          continue;
        }

        // A break must happen before the next work session.
        if (breakNeeded) {
          const breakStart = new Date(cursor);

          const breakEnd = new Date(
            breakStart.getTime() + BREAK_DURATION * MINUTE_MS,
          );

          const reservationDuringBreak = getNextReservation(
            breakStart,
            breakEnd,
          );

          if (reservationDuringBreak) {
            dailyUsedMinutes =
              (reservationDuringBreak.end.getTime() - dayStart.getTime()) /
              MINUTE_MS;

            resetDay();
            continue;
          }

          schedule.push({
            type: "break",
            title: "Take a 15-minute break",
            scheduledAt: breakStart,
            scheduledEndAt: breakEnd,
            duration: BREAK_DURATION,
          });

          cursor = breakEnd;
          dailyUsedMinutes += BREAK_DURATION;
          continuousWorkMinutes = 0;
        }

        // Recalculate task allocation after break.
        availableWorkMinutes = dailyAvailableMinutes - dailyWorkMinutes;

        taskMinutes = Math.min(
          remainingMinutes,
          availableWorkMinutes,
          BREAK_INTERVAL - continuousWorkMinutes,
        );

        const proposedEnd = new Date(
          cursor.getTime() + taskMinutes * MINUTE_MS,
        );

        // If the proposed task overlaps a reservation,
        // move the cursor beyond that reservation.
        const conflictingReservation = getNextReservation(cursor, proposedEnd);

        if (conflictingReservation) {
          const reservationEnd = conflictingReservation.end;

          const reservationDayStart = getLocalDateParts(
            reservationEnd,
            timezone,
          );

          const sameDay =
            Number(reservationDayStart.year) === calendarDate.year &&
            Number(reservationDayStart.month) === calendarDate.month &&
            Number(reservationDayStart.day) === calendarDate.day;

          if (!sameDay) {
            resetDay();
            continue;
          }

          const reservationStartOffset = Math.max(
            0,
            Math.ceil(
              (conflictingReservation.start.getTime() - dayStart.getTime()) /
                MINUTE_MS,
            ),
          );

          const reservationEndOffset = Math.ceil(
            (reservationEnd.getTime() - dayStart.getTime()) / MINUTE_MS,
          );

          dailyWorkMinutes += Math.max(
            0,
            reservationEndOffset -
              Math.max(dailyUsedMinutes, reservationStartOffset),
          );

          dailyUsedMinutes = Math.max(dailyUsedMinutes, reservationEndOffset);

          continuousWorkMinutes = 0;

          if (dailyWorkMinutes >= dailyAvailableMinutes) {
            resetDay();
          }

          continue;
        }

        if (proposedEnd > dayEnd) {
          resetDay();
          continue;
        }

        schedule.push({
          type: "task",
          taskTitle: task.title,
          estimatedDuration: taskMinutes,
          totalEstimatedDuration: task.estimatedDuration,
          scheduledAt: cursor,
          scheduledEndAt: proposedEnd,
          priority: task.priority,
          isSplit: taskMinutes < task.estimatedDuration,
        });

        remainingMinutes -= taskMinutes;
        dailyUsedMinutes += taskMinutes;
        dailyWorkMinutes += taskMinutes;
        continuousWorkMinutes += taskMinutes;

        if (remainingMinutes > 0) {
          resetDay();
        }
      }

      // 6. Report unscheduled work.
      if (remainingMinutes > 0) {
        return {
          success: false,
          message: "Not enough available time to schedule all tasks",
          schedule,
          unscheduledTasks: [
            {
              ...task,
              remainingMinutes,
            },
            ...sortedTasks.slice(taskIndex + 1),
          ],
        };
      }
    }

    // 7. Return schedule.
    return {
      success: true,
      schedule,
      totalScheduledTasks: sortedTasks.length,

      totalBreakMinutes: schedule
        .filter((item) => item.type === "break")
        .reduce((total, item) => total + item.duration, 0),

      totalProductiveMinutes: schedule
        .filter((item) => item.type === "task")
        .reduce((total, item) => total + item.estimatedDuration, 0),
    };
  } catch (error) {
    return {
      success: false,
      message: `Scheduling failed: ${error.message}`,
      schedule: [],
      unscheduledTasks: tasks,
    };
  }
};
