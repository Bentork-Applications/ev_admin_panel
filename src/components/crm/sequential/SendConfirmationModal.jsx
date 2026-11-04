import React, { useState } from "react";
import {
  Send,
  X,
  AlertTriangle,
  Users,
  Paperclip,
  Mail,
  MessageSquare,
  Sparkles,
  Calendar,
  Clock,
  ShieldAlert,
  Loader2,
  CheckCircle2
} from "lucide-react";

export const SendConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  roundNumber = 1,
  selectedCount = 0,
  subject = "",
  channel = "WHATSAPP",
  attachmentCount = 0,
  sending = false,
  initialSendMode = "MANUAL"
}) => {
  const isFinalRound = roundNumber === 5;

  // Dispatch execution timing: "IMMEDIATE" vs "SCHEDULED"
  const [dispatchTiming, setDispatchTiming] = useState("IMMEDIATE");
  const [scheduledDate, setScheduledDate] = useState(
    new Date(Date.now() + 86400000).toISOString().split("T")[0]
  );
  const [scheduledTime, setScheduledTime] = useState("10:00");

  // Execution mode: "MANUAL" vs "AUTOMATIC"
  const [sendMode, setSendMode] = useState(initialSendMode || "MANUAL");

  // Next round auto-schedule option
  const [scheduleNextRound, setScheduleNextRound] = useState(false);
  const [nextRoundDate, setNextRoundDate] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0]
  );
  const [nextRoundTime, setNextRoundTime] = useState("10:00");

  if (!isOpen) return null;

  const handleConfirmClick = () => {
    onConfirm?.({
      dispatchTiming,
      scheduledDate: dispatchTiming === "SCHEDULED" ? scheduledDate : null,
      scheduledTime: dispatchTiming === "SCHEDULED" ? scheduledTime : null,
      sendMode,
      scheduleNextRound: !isFinalRound && scheduleNextRound,
      nextRoundDate: !isFinalRound && scheduleNextRound ? nextRoundDate : null,
      nextRoundTime: !isFinalRound && scheduleNextRound ? nextRoundTime : null
    });
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        zIndex: 1400,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !sending) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "540px",
          maxHeight: "92vh",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "18px 24px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: "#FAFBFD"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                backgroundColor: isFinalRound ? "#FEF3C7" : "#EFF6FF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}
            >
              {isFinalRound ? (
                <Sparkles size={18} color="#D97706" />
              ) : (
                <Send size={18} color="#2563EB" />
              )}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                {isFinalRound ? "Final Round 5 Dispatch Confirmation" : `Confirm Dispatch – Round ${roundNumber}`}
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748B" }}>
                Review details, scheduling, and execution mode before confirming
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={sending}
            style={{
              background: "none",
              border: "none",
              color: "#64748B",
              cursor: sending ? "not-allowed" : "pointer",
              padding: "4px"
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div
          style={{
            padding: "20px 24px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            overflowY: "auto"
          }}
        >
          {/* Final Round 5 Special Warning Alert */}
          {isFinalRound ? (
            <div
              style={{
                backgroundColor: "#FFFBEB",
                border: "1.5px solid #FCD34D",
                borderRadius: "12px",
                padding: "14px 16px",
                display: "flex",
                gap: "12px",
                alignItems: "flex-start"
              }}
            >
              <AlertTriangle size={20} color="#D97706" style={{ flexShrink: 0, marginTop: "2px" }} />
              <div>
                <strong style={{ fontSize: "13px", color: "#92400E", display: "block" }}>
                  Final Round 5 Outreach – Campaign Conclusion
                </strong>
                <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#B45309", lineHeight: "1.4" }}>
                  This is Round 5, the concluding stage of the 5-round sequential follow-up flow. Dispatching this round will record final outreach and transition the overall campaign status to <strong>COMPLETED</strong>.
                </p>
              </div>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: "#F0FDF4",
                border: "1px solid #BBF7D0",
                borderRadius: "10px",
                padding: "11px 14px",
                display: "flex",
                gap: "10px",
                alignItems: "center"
              }}
            >
              <CheckCircle2 size={16} color="#16A34A" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: "12px", color: "#166534", lineHeight: 1.4 }}>
                <strong>Cascading workflow:</strong> Leads selected in Round {roundNumber} will automatically be eligible for Round {roundNumber + 1}.
              </div>
            </div>
          )}

          {/* Selected Summary Card */}
          <div
            style={{
              backgroundColor: "#F8FAFC",
              border: "1px solid #E2E8F0",
              borderRadius: "12px",
              padding: "14px 16px",
              display: "flex",
              flexDirection: "column",
              gap: "10px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12.5px", color: "#64748B" }}>Campaign Round:</span>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#1E40AF",
                  backgroundColor: "#DBEAFE",
                  padding: "2px 10px",
                  borderRadius: "10px"
                }}
              >
                Round {roundNumber} of 5
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12.5px", color: "#64748B" }}>Target Selected Leads:</span>
              <strong style={{ fontSize: "14px", color: "#2563EB" }}>
                {selectedCount} Leads
              </strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12.5px", color: "#64748B" }}>Delivery Channel:</span>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#0F172A",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px"
                }}
              >
                {channel === "WHATSAPP" && <MessageSquare size={13} color="#25D366" />}
                {channel === "EMAIL" && <Mail size={13} color="#2563EB" />}
                {channel === "BOTH" && <Sparkles size={13} color="#7C3AED" />}
                <span>
                  {channel === "BOTH" ? "WhatsApp & Email" : channel === "EMAIL" ? "Email" : "WhatsApp Outbound"}
                </span>
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12.5px", color: "#64748B" }}>Message Subject:</span>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#334155",
                  maxWidth: "260px",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis"
                }}
                title={subject}
              >
                {subject || "—"}
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12.5px", color: "#64748B" }}>Attachments:</span>
              <strong style={{ fontSize: "12px", color: "#0F172A" }}>
                {attachmentCount} file{attachmentCount === 1 ? "" : "s"} attached
              </strong>
            </div>
          </div>

          {/* Execution Mode (MANUAL vs AUTOMATIC) */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155" }}>
              Execution Mode
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setSendMode("MANUAL")}
                style={{
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: sendMode === "MANUAL" ? "2px solid #2563EB" : "1px solid #CBD5E1",
                  backgroundColor: sendMode === "MANUAL" ? "#EFF6FF" : "#FFFFFF",
                  color: sendMode === "MANUAL" ? "#1D4ED8" : "#475569",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  transition: "all 0.15s ease"
                }}
              >
                <span>MANUAL (Admin Trigger)</span>
              </button>

              <button
                type="button"
                onClick={() => setSendMode("AUTOMATIC")}
                style={{
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: sendMode === "AUTOMATIC" ? "2px solid #2563EB" : "1px solid #CBD5E1",
                  backgroundColor: sendMode === "AUTOMATIC" ? "#EFF6FF" : "#FFFFFF",
                  color: sendMode === "AUTOMATIC" ? "#1D4ED8" : "#475569",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  transition: "all 0.15s ease"
                }}
              >
                <span>AUTOMATIC (Scheduler)</span>
              </button>
            </div>
          </div>

          {/* Timing: Immediate Dispatch vs Schedule */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155" }}>
              Dispatch Timing
            </label>

            <div style={{ display: "flex", gap: "8px" }}>
              <label
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: dispatchTiming === "IMMEDIATE" ? "1.5px solid #2563EB" : "1px solid #CBD5E1",
                  backgroundColor: dispatchTiming === "IMMEDIATE" ? "#EFF6FF" : "#FFFFFF",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: dispatchTiming === "IMMEDIATE" ? "#1D4ED8" : "#475569"
                }}
              >
                <input
                  type="radio"
                  name="dispatchTiming"
                  checked={dispatchTiming === "IMMEDIATE"}
                  onChange={() => setDispatchTiming("IMMEDIATE")}
                  style={{ accentColor: "#2563EB" }}
                />
                <span>Send Immediately Now</span>
              </label>

              <label
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: dispatchTiming === "SCHEDULED" ? "1.5px solid #2563EB" : "1px solid #CBD5E1",
                  backgroundColor: dispatchTiming === "SCHEDULED" ? "#EFF6FF" : "#FFFFFF",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: dispatchTiming === "SCHEDULED" ? "#1D4ED8" : "#475569"
                }}
              >
                <input
                  type="radio"
                  name="dispatchTiming"
                  checked={dispatchTiming === "SCHEDULED"}
                  onChange={() => setDispatchTiming("SCHEDULED")}
                  style={{ accentColor: "#2563EB" }}
                />
                <span>Schedule for Later</span>
              </label>
            </div>

            {dispatchTiming === "SCHEDULED" && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "10px",
                  backgroundColor: "#F8FAFC",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #E2E8F0"
                }}
              >
                <div>
                  <label style={{ fontSize: "11px", color: "#64748B", display: "block", marginBottom: "3px" }}>
                    Planned Date
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "6px 8px",
                      borderRadius: "6px",
                      border: "1px solid #CBD5E1",
                      fontSize: "12px",
                      boxSizing: "border-box"
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "11px", color: "#64748B", display: "block", marginBottom: "3px" }}>
                    Planned Time
                  </label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "6px 8px",
                      borderRadius: "6px",
                      border: "1px solid #CBD5E1",
                      fontSize: "12px",
                      boxSizing: "border-box"
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Next-Round Scheduling Option (for Rounds 1 to 4) */}
          {!isFinalRound && (
            <div
              style={{
                border: "1px solid #E2E8F0",
                borderRadius: "10px",
                padding: "12px 14px",
                backgroundColor: scheduleNextRound ? "#F0F9FF" : "#F8FAFC"
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="checkbox"
                    checked={scheduleNextRound}
                    onChange={(e) => setScheduleNextRound(e.target.checked)}
                    style={{ width: "16px", height: "16px", accentColor: "#0284C7" }}
                  />
                  <div>
                    <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#0F172A" }}>
                      Pre-schedule Next Round (Round {roundNumber + 1})
                    </span>
                    <p style={{ margin: "1px 0 0 0", fontSize: "11px", color: "#64748B" }}>
                      Automatically set planned date for Round {roundNumber + 1}
                    </p>
                  </div>
                </div>
                <Calendar size={16} color="#0284C7" />
              </label>

              {scheduleNextRound && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px",
                    marginTop: "10px",
                    paddingTop: "10px",
                    borderTop: "1px dashed #BAE6FD"
                  }}
                >
                  <div>
                    <label style={{ fontSize: "11px", color: "#0369A1", display: "block", marginBottom: "3px" }}>
                      Round {roundNumber + 1} Date
                    </label>
                    <input
                      type="date"
                      value={nextRoundDate}
                      onChange={(e) => setNextRoundDate(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "6px 8px",
                        borderRadius: "6px",
                        border: "1px solid #BAE6FD",
                        fontSize: "12px",
                        boxSizing: "border-box"
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", color: "#0369A1", display: "block", marginBottom: "3px" }}>
                      Round {roundNumber + 1} Time
                    </label>
                    <input
                      type="time"
                      value={nextRoundTime}
                      onChange={(e) => setNextRoundTime(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "6px 8px",
                        borderRadius: "6px",
                        border: "1px solid #BAE6FD",
                        fontSize: "12px",
                        boxSizing: "border-box"
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: "16px 24px",
            borderTop: "1px solid #E2E8F0",
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            backgroundColor: "#FAFBFD"
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            style={{
              padding: "9px 18px",
              borderRadius: "8px",
              backgroundColor: "#FFFFFF",
              border: "1px solid #CBD5E1",
              fontSize: "13px",
              fontWeight: 600,
              color: "#475569",
              cursor: sending ? "not-allowed" : "pointer"
            }}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={sending}
            style={{
              padding: "9px 22px",
              borderRadius: "8px",
              backgroundColor: sending ? "#94A3B8" : isFinalRound ? "#D97706" : "#16A34A",
              border: "none",
              fontSize: "13px",
              fontWeight: 600,
              color: "#FFFFFF",
              cursor: sending ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: isFinalRound
                ? "0 2px 6px rgba(217, 119, 6, 0.3)"
                : "0 2px 6px rgba(22, 163, 74, 0.25)"
            }}
          >
            {sending ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Processing Dispatch...</span>
              </>
            ) : dispatchTiming === "SCHEDULED" ? (
              <>
                <Clock size={15} />
                <span>Schedule Round {roundNumber} for {selectedCount} Leads</span>
              </>
            ) : (
              <>
                <Send size={15} />
                <span>
                  {isFinalRound ? `Execute Final Round 5 (${selectedCount} Leads)` : `Confirm & Send to ${selectedCount} Leads`}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
