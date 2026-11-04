import React, { useMemo } from "react";
import {
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Users,
  Send,
  Check,
  AlertCircle,
  Clock,
  ArrowRight,
  FileSpreadsheet,
  Calendar,
  Layers,
  BarChart2,
  Lock
} from "lucide-react";
import {
  formatFollowUpDate,
  formatFollowUpTime
} from "../../../utils/sequentialScheduleUtils";

const ROUND_NUMBERS = [1, 2, 3, 4, 5];

export const CampaignProgressDashboard = ({
  campaign,
  onSelectRound
}) => {
  const totalImportedLeads = campaign?.totalImportedLeads || 0;

  // Calculate funnel progression and metrics
  const funnelData = useMemo(() => {
    const rounds = campaign?.rounds || {};
    return ROUND_NUMBERS.map((num) => {
      const r = rounds[num] || {
        roundNumber: num,
        title: `Round ${num}`,
        status: num === 1 ? "READY" : "LOCKED",
        eligibleLeadIds: [],
        selectedLeadIds: [],
        sentCount: 0,
        deliveredCount: 0,
        failedCount: 0
      };

      const eligible = r.eligibleLeadIds?.length || 0;
      const selected = r.selectedLeadIds?.length || 0;
      const retentionPercent =
        totalImportedLeads > 0 ? Math.round((eligible / totalImportedLeads) * 100) : 0;

      return {
        roundNumber: num,
        title: r.title || `Round ${num}`,
        status: r.status || "LOCKED",
        eligible,
        selected,
        sent: r.sentCount || 0,
        delivered: r.deliveredCount || 0,
        failed: r.failedCount || 0,
        plannedDate: r.plannedDate || null,
        plannedTime: r.plannedTime || null,
        retentionPercent,
        isCompleted: (r.status || "").toUpperCase() === "COMPLETED"
      };
    });
  }, [campaign?.rounds, totalImportedLeads]);

  // Aggregate stats across all rounds
  const totals = useMemo(() => {
    let sent = 0;
    let delivered = 0;
    let failed = 0;
    let completedCount = 0;

    funnelData.forEach((f) => {
      sent += f.sent;
      delivered += f.delivered;
      failed += f.failed;
      if (f.isCompleted) completedCount++;
    });

    const deliveryRate = sent > 0 ? Math.round((delivered / sent) * 100) : 0;
    const progressPercent = Math.round((completedCount / 5) * 100);

    return {
      sent,
      delivered,
      failed,
      completedCount,
      deliveryRate,
      progressPercent
    };
  }, [funnelData]);

  if (!campaign) return null;

  const isAllCompleted = totals.completedCount === 5;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* 1. Campaign Completion Celebration Banner (if 5 rounds completed) */}
      {isAllCompleted && (
        <div
          style={{
            backgroundColor: "#F0FDF4",
            border: "1.5px solid #86EFAC",
            borderRadius: "14px",
            padding: "18px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "16px",
            boxShadow: "0 4px 12px rgba(22, 163, 74, 0.08)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "50%",
                backgroundColor: "#DCFCE7",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}
            >
              <Sparkles size={24} color="#16A34A" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#166534" }}>
                Sequential Follow-up Campaign 100% Completed!
              </h3>
              <p style={{ margin: "3px 0 0 0", fontSize: "13px", color: "#15803D" }}>
                All 5 follow-up rounds have been successfully executed for this batch. All dispatch activities and statuses are persisted.
              </p>
            </div>
          </div>

          <span
            style={{
              padding: "6px 14px",
              borderRadius: "20px",
              backgroundColor: "#16A34A",
              color: "#FFFFFF",
              fontSize: "12.5px",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <Check size={14} strokeWidth={3} />
            <span>5 / 5 Rounds Done</span>
          </span>
        </div>
      )}

      {/* 2. Top Metric KPI Overview */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px" }}>
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            padding: "16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
          }}
        >
          <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 500 }}>Total Enrolled Batch</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#0F172A", marginTop: "4px" }}>
            {totalImportedLeads}
          </div>
          <div style={{ fontSize: "11px", color: "#64748B", marginTop: "4px" }}>
            Initial imported batch
          </div>
        </div>

        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            padding: "16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
          }}
        >
          <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 500 }}>Completed Rounds</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#2563EB", marginTop: "4px" }}>
            {totals.completedCount} / 5
          </div>
          <div style={{ fontSize: "11px", color: "#2563EB", fontWeight: 600, marginTop: "4px" }}>
            {totals.progressPercent}% workflow progress
          </div>
        </div>

        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            padding: "16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
          }}
        >
          <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 500 }}>Messages Dispatched</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#0F172A", marginTop: "4px" }}>
            {totals.sent}
          </div>
          <div style={{ fontSize: "11px", color: "#64748B", marginTop: "4px" }}>
            Across completed rounds
          </div>
        </div>

        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            padding: "16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
          }}
        >
          <div style={{ fontSize: "12px", color: "#166534", fontWeight: 500 }}>Delivered Confirmations</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#166534", marginTop: "4px" }}>
            {totals.delivered}
          </div>
          <div style={{ fontSize: "11px", color: "#166534", fontWeight: 600, marginTop: "4px" }}>
            {totals.deliveryRate}% delivery rate
          </div>
        </div>

        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "12px",
            border: "1px solid #E2E8F0",
            padding: "16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
          }}
        >
          <div style={{ fontSize: "12px", color: totals.failed > 0 ? "#DC2626" : "#64748B", fontWeight: 500 }}>
            Delivery Failures
          </div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: totals.failed > 0 ? "#DC2626" : "#0F172A", marginTop: "4px" }}>
            {totals.failed}
          </div>
          <div style={{ fontSize: "11px", color: totals.failed > 0 ? "#DC2626" : "#64748B", marginTop: "4px" }}>
            {totals.failed > 0 ? "Eligible for retry" : "All delivered"}
          </div>
        </div>
      </div>

      {/* 3. Five-Round Cascade Funnel Visualization */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "14px",
          border: "1px solid #E2E8F0",
          padding: "22px 24px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
          display: "flex",
          flexDirection: "column",
          gap: "18px"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
              Five-Round Sequential Follow-up Funnel
            </h3>
            <p style={{ margin: "2px 0 0 0", fontSize: "12.5px", color: "#64748B" }}>
              Visual breakdown of lead progression through each sequential outreach stage.
            </p>
          </div>

          <div style={{ fontSize: "12px", color: "#64748B" }}>
            Initial Batch: <strong>{totalImportedLeads} Leads</strong>
          </div>
        </div>

        {/* Funnel Rows */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {funnelData.map((f, idx) => {
            const isLocked = f.status.toUpperCase() === "LOCKED";
            const percentWidth = Math.max(12, Math.min(100, f.retentionPercent));

            return (
              <div
                key={f.roundNumber}
                onClick={() => {
                  if (!isLocked) onSelectRound?.(f.roundNumber);
                }}
                style={{
                  padding: "14px 18px",
                  borderRadius: "10px",
                  border: "1px solid #E2E8F0",
                  backgroundColor: f.isCompleted
                    ? "#F0FDF4"
                    : isLocked
                    ? "#F8FAFC"
                    : "#FFFFFF",
                  cursor: isLocked ? "not-allowed" : "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  transition: "all 0.15s ease",
                  opacity: isLocked ? 0.7 : 1
                }}
              >
                {/* Row Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div
                      style={{
                        width: "28px",
                        height: "28px",
                        borderRadius: "50%",
                        backgroundColor: f.isCompleted
                          ? "#16A34A"
                          : isLocked
                          ? "#E2E8F0"
                          : "#2563EB",
                        color: "#FFFFFF",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "12px",
                        fontWeight: 700
                      }}
                    >
                      {f.isCompleted ? <Check size={14} strokeWidth={3} /> : f.roundNumber}
                    </div>

                    <div>
                      <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0F172A" }}>
                        {f.title}
                      </div>
                      <div style={{ fontSize: "11px", color: "#64748B" }}>
                        {idx === 0
                          ? "Initial batch from file upload"
                          : `Cascaded from Round ${f.roundNumber - 1} selection`}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "3px" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "10.5px",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            backgroundColor: f.isCompleted ? "#DCFCE7" : f.plannedDate ? "#EFF6FF" : "#F1F5F9",
                            color: f.isCompleted ? "#166534" : f.plannedDate ? "#1D4ED8" : "#64748B",
                            fontWeight: 600
                          }}
                        >
                          <Calendar size={10} color={f.isCompleted ? "#16A34A" : f.plannedDate ? "#2563EB" : "#94A3B8"} />
                          <span>
                            {f.isCompleted
                              ? "Round Completed"
                              : f.plannedDate
                              ? `Next Follow-Up: ${formatFollowUpDate(f.plannedDate)} at ${formatFollowUpTime(f.plannedTime)}`
                              : "Next Follow-Up: Not Scheduled"}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>
                        {f.eligible} Leads Eligible
                      </div>
                      <div style={{ fontSize: "11px", color: "#2563EB", fontWeight: 600 }}>
                        {f.selected} Selected ({f.retentionPercent}% of batch)
                      </div>
                    </div>

                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "3px 9px",
                        borderRadius: "10px",
                        backgroundColor: f.isCompleted
                          ? "#DCFCE7"
                          : isLocked
                          ? "#F1F5F9"
                          : "#EFF6FF",
                        color: f.isCompleted
                          ? "#166534"
                          : isLocked
                          ? "#64748B"
                          : "#1D4ED8",
                        border: `1px solid ${
                          f.isCompleted ? "#BBF7D0" : isLocked ? "#CBD5E1" : "#BFDBFE"
                        }`
                      }}
                    >
                      {f.status}
                    </span>
                  </div>
                </div>

                {/* Progress Bar representation */}
                <div
                  style={{
                    width: "100%",
                    height: "7px",
                    borderRadius: "4px",
                    backgroundColor: "#F1F5F9",
                    overflow: "hidden"
                  }}
                >
                  <div
                    style={{
                      width: `${percentWidth}%`,
                      height: "100%",
                      borderRadius: "4px",
                      backgroundColor: f.isCompleted
                        ? "#16A34A"
                        : isLocked
                        ? "#CBD5E1"
                        : "#2563EB",
                      transition: "width 0.3s ease"
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
