
const BREAK_DURATION = 15;
const BREAK_INTERVAL = 90;
const DEFAULT_START_HOUR = 9;

const priorityOrder = {
  urgent: 1,
  high: 2,
  medium: 3,
  low: 4,
};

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
      parts.map((part) => [part.type, part.value])
    );

    const representedUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute)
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

  return Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );
};

const addCalendarDays = (year, month, day, days) => {
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
};

export const scheduleTasks = ({
  tasks,
  durationDays,
  dailyAvailableMinutes,
  workingDays,
  timezone = "Asia/Kolkata",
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
      workingDays.length === 0
    ) {
      throw new Error("Invalid scheduling input");
    }

    new Intl.DateTimeFormat("en-US", { timeZone: timezone });

    for (const task of tasks) {
      if (
        !Number.isInteger(task.estimatedDuration) ||
        task.estimatedDuration <= 0 ||
        !priorityOrder[task.priority]
      ) {
        throw new Error(`Invalid task: ${task.title}`);
      }
    }

    // 2. Sort tasks by priority.
    const sortedTasks = [...tasks].sort(
      (a, b) =>
        priorityOrder[a.priority] - priorityOrder[b.priority]
    );

    // 3. Get current local date.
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

    // 4. Schedule tasks.
    for (let taskIndex = 0; taskIndex < sortedTasks.length; taskIndex++) {
      const task = sortedTasks[taskIndex];
      let remainingMinutes = task.estimatedDuration;

      while (remainingMinutes > 0 && currentDay < durationDays) {
        const calendarDate = addCalendarDays(
          Number(localDate.year),
          Number(localDate.month),
          Number(localDate.day),
          currentDay
        );

        const weekday = new Date(
          Date.UTC(
            calendarDate.year,
            calendarDate.month - 1,
            calendarDate.day
          )
        ).getUTCDay();

        // Skip non-working days.
        if (!workingDays.includes(weekday)) {
          resetDay();
          continue;
        }

        // Skip exhausted days.
        if (dailyWorkMinutes >= dailyAvailableMinutes) {
          resetDay();
          continue;
        }

        // If the continuous-work limit is reached,
        // insert a break before scheduling more work.
        const breakNeeded =
          continuousWorkMinutes >= BREAK_INTERVAL;

        const breakMinutes = breakNeeded ? BREAK_DURATION : 0;

        const availableMinutes =
          dailyAvailableMinutes - dailyWorkMinutes;

        const availableAfterBreak =
          availableMinutes - breakMinutes;

        if (availableAfterBreak <= 0) {
          resetDay();
          continue;
        }

        const remainingContinuousMinutes =
          BREAK_INTERVAL - (breakNeeded ? 0 : continuousWorkMinutes);

        const taskMinutes = Math.min(
          remainingMinutes,
          availableAfterBreak,
          remainingContinuousMinutes
        );

        if (taskMinutes <= 0) {
          throw new Error("Scheduler could not allocate task time");
        }

        const taskStartMinutes =
          DEFAULT_START_HOUR * 60 +
          dailyUsedMinutes +
          breakMinutes;

        // Do not schedule beyond midnight.
        if (taskStartMinutes + taskMinutes > 24 * 60) {
          resetDay();
          continue;
        }

        const startTime = zonedDateTimeToUtc(
          calendarDate.year,
          calendarDate.month,
          calendarDate.day,
          Math.floor(taskStartMinutes / 60),
          taskStartMinutes % 60,
          timezone
        );

        // Never schedule tasks in the past.
        if (startTime <= now) {
          resetDay();
          continue;
        }

        // Insert break.
        if (breakNeeded) {
          const breakStart = new Date(
            startTime.getTime() - BREAK_DURATION * 60 * 1000
          );

          schedule.push({
            type: "break",
            title: "Take a 15-minute break",
            scheduledAt: breakStart,
            scheduledEndAt: startTime,
            duration: BREAK_DURATION,
          });

          dailyUsedMinutes += BREAK_DURATION;
          continuousWorkMinutes = 0;
        }

        const endTime = new Date(
          startTime.getTime() + taskMinutes * 60 * 1000
        );

        schedule.push({
          type: "task",
          taskTitle: task.title,
          estimatedDuration: taskMinutes,
          totalEstimatedDuration: task.estimatedDuration,
          scheduledAt: startTime,
          scheduledEndAt: endTime,
          priority: task.priority,
          isSplit: taskMinutes < task.estimatedDuration,
        });

        remainingMinutes -= taskMinutes;
        dailyUsedMinutes += taskMinutes;
        dailyWorkMinutes += taskMinutes;
        continuousWorkMinutes += taskMinutes;

        // If the task still has remaining work,
        // continue on the next working day.
        if (remainingMinutes > 0) {
          resetDay();
        }
      }

      // 5. Report unscheduled work.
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

    // 6. Return schedule.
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
