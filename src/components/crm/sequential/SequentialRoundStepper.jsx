import React from "react";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Users,
  Check,
  Sparkles,
  ArrowRight,
  Hourglass
} from "lucide-react";
import {
  formatFollowUpDate,
  formatFollowUpTime,
  computeRoundStatus,
  getRoundStatusBadge
} from "../../../utils/sequentialScheduleUtils";

export const SequentialRoundStepper = ({
  rounds = {},
  activeRound = 1,
  onSelectRound
}) => {
  const roundNumbers = [1, 2, 3, 4, 5];

  return (
    <div style={{ width: "100%", marginBottom: "20px" }}>
      {/* 5 Round Cards Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
          gap: "12px",
          position: "relative"
        }}
      >
        {roundNumbers.map((num) => {
          const r = rounds[num] || {
            roundNumber: num,
            title: `Round ${num}`,
            status: "Not Scheduled",
            eligibleLeadIds: [],
            selectedLeadIds: [],
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            plannedDate: null,
            plannedTime: null
          };

          const isCurrent = activeRound === num;
          const previousRoundCompleted = num === 1 || (rounds[num - 1]?.status || "").toUpperCase() === "COMPLETED";
          const roundStatus = computeRoundStatus(r, previousRoundCompleted);
          const badge = getRoundStatusBadge(roundStatus);
          const selectedCount = r.selectedLeadIds?.length || r.eligibleLeadIds?.length || 0;
          const isCompleted = roundStatus === "Completed";
          const isOverdue = roundStatus === "Overdue";
          const isScheduled = roundStatus === "Scheduled";
          const isLastRound = num === 5;

          const getStatusIcon = () => {
            if (isCompleted) return <Check size={11} strokeWidth={3} />;
            if (isOverdue) return <AlertCircle size={11} />;
            if (roundStatus === "Pending") return <Hourglass size={11} />;
            if (isScheduled) return <Clock size={11} />;
            return <Calendar size={11} />;
          };

          return (
            <div
              key={num}
              onClick={() => onSelectRound?.(num)}
              style={{
                backgroundColor: isCurrent ? "#FFFFFF" : "#F8FAFC",
                borderRadius: "14px",
                border: isCurrent
                  ? "2px solid #2563EB"
                  : isCompleted
                  ? "1px solid #BBF7D0"
                  : isOverdue
                  ? "1px solid #FECACA"
                  : "1px solid #E2E8F0",
                boxShadow: isCurrent
                  ? "0 4px 14px rgba(37, 99, 235, 0.12)"
                  : "0 1px 3px rgba(0,0,0,0.02)",
                padding: "14px",
                cursor: "pointer",
                transition: "all 0.15s ease",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                minHeight: "185px",
                position: "relative"
              }}
            >
              {/* Top Row: Round Number & Status Badge */}
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                    gap: "6px"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <div
                      style={{
                        width: "24px",
                        height: "24px",
                        borderRadius: "50%",
                        backgroundColor: isCurrent
                          ? "#2563EB"
                          : isCompleted
                          ? "#16A34A"
                          : isOverdue
                          ? "#DC2626"
                          : "#E2E8F0",
                        color: isCurrent || isCompleted || isOverdue ? "#FFFFFF" : "#475569",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "11px",
                        fontWeight: 700,
                        flexShrink: 0
                      }}
                    >
                      {isCompleted ? <Check size={13} strokeWidth={3} /> : num}
                    </div>
                    <span
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: isCurrent ? "#1E40AF" : "#0F172A",
                        whiteSpace: "nowrap"
                      }}
                    >
                      Round {num}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      fontSize: "10px",
                      fontWeight: 700,
                      padding: "2px 7px",
                      borderRadius: "10px",
                      backgroundColor: badge.bg,
                      color: badge.text,
                      border: `1px solid ${badge.border}`,
                      flexShrink: 0
                    }}
                  >
                    {getStatusIcon()}
                    <span>{roundStatus}</span>
                  </span>
                </div>

                {/* Subtitle / Title */}
                <div
                  style={{
                    fontSize: "11.5px",
                    color: isCurrent ? "#1E293B" : "#64748B",
                    fontWeight: isCurrent ? 600 : 500,
                    marginBottom: "8px",
                    lineHeight: "1.3",
                    height: "28px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical"
                  }}
                  title={r.title || `Round ${num}`}
                >
                  {r.title || `Round ${num}`}
                </div>

                {isLastRound && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      backgroundColor: "#FEF3C7",
                      color: "#92400E",
                      border: "1px solid #FDE68A",
                      padding: "1px 6px",
                      borderRadius: "6px",
                      fontSize: "9.5px",
                      fontWeight: 700,
                      marginBottom: "6px"
                    }}
                  >
                    <Sparkles size={10} color="#D97706" />
                    <span>FINAL ROUND</span>
                  </div>
                )}

                {/* Follow-Up Date & Time Box */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "3px",
                    fontSize: "11px",
                    backgroundColor: isCompleted
                      ? "#F0FDF4"
                      : isOverdue
                      ? "#FEF2F2"
                      : r.plannedDate
                      ? "#EFF6FF"
                      : "#FFFFFF",
                    padding: "6px 8px",
                    borderRadius: "8px",
                    border: `1px solid ${
                      isCompleted
                        ? "#BBF7D0"
                        : isOverdue
                        ? "#FECACA"
                        : r.plannedDate
                        ? "#BFDBFE"
                        : "#E2E8F0"
                    }`,
                    marginBottom: "8px"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <Calendar
                        size={11}
                        color={
                          isCompleted
                            ? "#16A34A"
                            : isOverdue
                            ? "#DC2626"
                            : r.plannedDate
                            ? "#2563EB"
                            : "#94A3B8"
                        }
                      />
                      <span
                        style={{
                          fontWeight: 700,
                          color: isCompleted
                            ? "#166534"
                            : isOverdue
                            ? "#B91C1C"
                            : r.plannedDate
                            ? "#1D4ED8"
                            : "#64748B"
                        }}
                      >
                        {isCompleted
                          ? "Completed"
                          : r.plannedDate
                          ? formatFollowUpDate(r.plannedDate)
                          : "Not Scheduled"}
                      </span>
                    </div>

                    {!isCompleted && r.plannedDate && (
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          color: isOverdue ? "#B91C1C" : "#1D4ED8"
                        }}
                      >
                        {formatFollowUpTime(r.plannedTime)}
                      </span>
                    )}
                  </div>

                  {!isCompleted && !r.plannedDate && (
                    <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#94A3B8", fontSize: "10px" }}>
                      <Clock size={10} color="#94A3B8" />
                      <span>Time: Not Scheduled</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Row: Selected Leads & Active Arrow */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: "6px",
                  borderTop: "1px dashed #E2E8F0",
                  fontSize: "11px"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#475569", fontWeight: 600 }}>
                  <Users size={12} color="#64748B" />
                  <span>{selectedCount} Leads</span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "3px",
                    color: isCurrent ? "#2563EB" : "#64748B",
                    fontWeight: 600,
                    fontSize: "10.5px"
                  }}
                >
                  <span>{isCurrent ? "Active" : "Open"}</span>
                  <ArrowRight size={11} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SequentialRoundStepper;
