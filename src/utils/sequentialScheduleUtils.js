/**
 * Utility functions for 5-Round Sequential Follow-up Scheduling & Activity Hub Integration
 */

export const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const getLocalTimeString = (d = new Date()) => {
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${hours}:${mins}`;
};

export const isScheduleToday = (plannedDate) => {
  if (!plannedDate) return false;
  return String(plannedDate).slice(0, 10) === getLocalDateString();
};

export const isScheduleDueOrPassed = (plannedDate, plannedTime) => {
  if (!plannedDate) return true;
  try {
    const dateStr = String(plannedDate).slice(0, 10);
    const timeStr = plannedTime ? String(plannedTime).slice(0, 5) : "00:00";
    const [year, month, day] = dateStr.split("-").map(Number);
    const [hours, minutes] = timeStr.split(":").map(Number);
    const target = new Date(year, month - 1, day, hours, minutes, 0);
    return target.getTime() <= Date.now();
  } catch {
    return true;
  }
};

export const isScheduleFuture = (plannedDate, plannedTime) => {
  if (!plannedDate) return false;
  return !isScheduleDueOrPassed(plannedDate, plannedTime);
};

/**
 * Compute the standard round status strictly matching the 5 required states:
 * - "Completed"
 * - "Overdue"
 * - "Pending"
 * - "Scheduled"
 * - "Not Scheduled"
 */
export const computeRoundStatus = (roundData = {}, previousRoundCompleted = true) => {
  const rawStatus = (roundData.status || "").toUpperCase();
  if (rawStatus === "COMPLETED") {
    return "Completed";
  }

  const plannedDate = roundData.plannedDate;
  const plannedTime = roundData.plannedTime;

  if (!plannedDate) {
    return "Not Scheduled";
  }

  // If previous round is not completed yet, this round is Pending completion of earlier rounds
  if (!previousRoundCompleted) {
    return "Pending";
  }

  // If scheduled date & time has arrived or passed and round not completed
  if (isScheduleDueOrPassed(plannedDate, plannedTime)) {
    return "Overdue";
  }

  // Scheduled for today or future
  return "Scheduled";
};

export const getRoundStatusBadge = (status) => {
  switch (status) {
    case "Completed":
      return {
        label: "Completed",
        bg: "#DCFCE7",
        text: "#15803D",
        border: "#BBF7D0"
      };
    case "Overdue":
      return {
        label: "Overdue",
        bg: "#FEE2E2",
        text: "#B91C1C",
        border: "#FECACA"
      };
    case "Pending":
      return {
        label: "Pending",
        bg: "#FEF3C7",
        text: "#92400E",
        border: "#FDE68A"
      };
    case "Scheduled":
      return {
        label: "Scheduled",
        bg: "#EFF6FF",
        text: "#1D4ED8",
        border: "#BFDBFE"
      };
    case "Not Scheduled":
    default:
      return {
        label: "Not Scheduled",
        bg: "#F1F5F9",
        text: "#64748B",
        border: "#CBD5E1"
      };
  }
};

/**
 * Compute the activity status for Sales Activities & Follow-Up Hub:
 * Returns: "Scheduled" | "Waiting" | "Due Today" | "Completed" | "Overdue"
 */
export const computeSequentialActivityStatus = (roundData = {}, previousRoundCompleted = true) => {
  const rawStatus = (roundData.status || "").toUpperCase();
  if (rawStatus === "COMPLETED") {
    return "Completed";
  }

  // If previous round is NOT completed, the next round must remain in Waiting status
  if (!previousRoundCompleted) {
    return "Waiting";
  }

  const plannedDate = roundData.plannedDate;
  const plannedTime = roundData.plannedTime;

  if (!plannedDate) {
    return "Scheduled";
  }

  if (isScheduleToday(plannedDate)) {
    return "Due Today";
  }

  if (isScheduleDueOrPassed(plannedDate, plannedTime)) {
    return "Overdue";
  }

  return "Scheduled";
};

export const formatScheduleDisplay = (plannedDate, plannedTime) => {
  if (!plannedDate) return "Not Scheduled";
  try {
    const dateFormatted = formatFollowUpDate(plannedDate);
    const timeFormatted = plannedTime ? ` at ${formatFollowUpTime(plannedTime)}` : "";
    return `${dateFormatted}${timeFormatted}`;
  } catch {
    return `${plannedDate} ${plannedTime || ""}`;
  }
};

/**
 * Format follow-up date safely in user's local timezone.
 * Returns formatted date (e.g. "Nov 4, 2026") or "Not Scheduled" if empty.
 */
export const formatFollowUpDate = (dateVal) => {
  if (!dateVal) return "Not Scheduled";
  try {
    const rawStr = String(dateVal).trim();
    if (!rawStr || rawStr === "null" || rawStr === "undefined") return "Not Scheduled";
    if (rawStr.match(/^\d{4}-\d{2}-\d{2}/)) {
      const [year, month, day] = rawStr.slice(0, 10).split("-").map(Number);
      const d = new Date(year, month - 1, day);
      if (isNaN(d.getTime())) return "Not Scheduled";
      return d.toLocaleDateString([], {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "Not Scheduled";
    return d.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  } catch {
    return String(dateVal);
  }
};

/**
 * Format follow-up time safely in user's local timezone.
 * Returns formatted 12-hour local time (e.g. "10:00 AM") or "Not Scheduled" if empty.
 */
export const formatFollowUpTime = (timeVal) => {
  if (!timeVal) return "Not Scheduled";
  try {
    const rawStr = String(timeVal).trim();
    if (!rawStr || rawStr === "null" || rawStr === "undefined") return "Not Scheduled";
    const match = rawStr.match(/^(\d{1,2}):(\d{2})/);
    if (match) {
      const hours = Number(match[1]);
      const minutes = Number(match[2]);
      const d = new Date();
      d.setHours(hours, minutes, 0, 0);
      return d.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
      });
    }
    const d = new Date(timeVal);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
      });
    }
    return rawStr.slice(0, 5);
  } catch {
    return String(timeVal);
  }
};

/**
 * Compute unified follow-up information for Lead & Activity Cards.
 * Always returns exact local formatted date, time, status, and whether schedule is present.
 */
export const getFollowUpStatus = (dateVal, timeVal, isClosed = false) => {
  const hasDate = Boolean(dateVal && String(dateVal).trim() !== "" && String(dateVal) !== "null");
  const hasTime = Boolean(timeVal && String(timeVal).trim() !== "" && String(timeVal) !== "null");

  if (!hasDate && !hasTime) {
    return {
      hasSchedule: false,
      dateText: "Not Scheduled",
      timeText: "Not Scheduled",
      type: "none",
      label: "Not Scheduled",
      isOverdue: false,
      isToday: false,
      isUpcoming: false
    };
  }

  const dateText = hasDate ? formatFollowUpDate(dateVal) : "Not Scheduled";
  const timeText = hasTime ? formatFollowUpTime(timeVal) : "Not Scheduled";

  if (!hasDate) {
    return {
      hasSchedule: hasTime,
      dateText: "Not Scheduled",
      timeText,
      type: "none",
      label: hasTime ? `Time: ${timeText}` : "Not Scheduled",
      isOverdue: false,
      isToday: false,
      isUpcoming: false
    };
  }

  const todayStr = getLocalDateString();
  const dateStr = String(dateVal).slice(0, 10);

  if (dateStr === todayStr) {
    return {
      hasSchedule: true,
      dateText: "Today",
      displayDate: dateText,
      timeText,
      type: "today",
      label: hasTime ? `Today at ${timeText}` : "Due Today",
      isOverdue: false,
      isToday: true,
      isUpcoming: false
    };
  } else if (dateStr < todayStr && !isClosed) {
    const [y1, m1, d1] = todayStr.split("-").map(Number);
    const [y2, m2, d2] = dateStr.split("-").map(Number);
    const diffMs = new Date(y1, m1 - 1, d1).getTime() - new Date(y2, m2 - 1, d2).getTime();
    const diffDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
    return {
      hasSchedule: true,
      dateText,
      timeText,
      type: "overdue",
      diffDays,
      label: `Overdue (${diffDays}d ago)`,
      isOverdue: true,
      isToday: false,
      isUpcoming: false
    };
  } else {
    return {
      hasSchedule: true,
      dateText,
      timeText,
      type: "upcoming",
      label: `${dateText}${hasTime ? ` at ${timeText}` : ""}`,
      isOverdue: false,
      isToday: false,
      isUpcoming: true
    };
  }
};


