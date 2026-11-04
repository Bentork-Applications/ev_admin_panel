import React, { useState, useMemo } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  RotateCcw,
  Search,
  Filter,
  Paperclip,
  Phone,
  Mail,
  Building,
  Calendar,
  Send,
  Loader2,
  MessageSquare,
  Sparkles,
  ExternalLink
} from "lucide-react";

export const SequentialHistoryView = ({
  roundNumber = 1,
  history = [],
  onRetryFailed,
  retrying = false,
  isCompleted = false
}) => {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      // Status
      if (statusFilter !== "ALL") {
        const s = (item.status || "SENT").toUpperCase();
        if (s !== statusFilter) return false;
      }

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (item.leadName || item.name || "").toLowerCase();
        const phone = (item.mobile || item.phone || "").toLowerCase();
        const email = (item.email || "").toLowerCase();
        const subject = (item.subject || "").toLowerCase();

        return (
          name.includes(q) ||
          phone.includes(q) ||
          email.includes(q) ||
          subject.includes(q)
        );
      }

      return true;
    });
  }, [history, statusFilter, searchQuery]);

  // Counts
  const deliveredCount = history.filter(
    (h) => (h.status || "").toUpperCase() === "DELIVERED"
  ).length;

  const failedCount = history.filter(
    (h) => (h.status || "").toUpperCase() === "FAILED"
  ).length;

  const renderStatusBadge = (rawStatus) => {
    const s = (rawStatus || "SENT").toUpperCase();
    if (s === "DELIVERED") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "11px",
            fontWeight: 700,
            padding: "2px 8px",
            borderRadius: "12px",
            backgroundColor: "#DCFCE7",
            color: "#166534",
            border: "1px solid #BBF7D0"
          }}
        >
          <CheckCircle2 size={11} />
          <span>DELIVERED</span>
        </span>
      );
    }
    if (s === "FAILED") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "11px",
            fontWeight: 700,
            padding: "2px 8px",
            borderRadius: "12px",
            backgroundColor: "#FEE2E2",
            color: "#991B1B",
            border: "1px solid #FECACA"
          }}
        >
          <AlertCircle size={11} />
          <span>FAILED</span>
        </span>
      );
    }
    if (s === "PENDING" || s === "PROCESSING") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "11px",
            fontWeight: 700,
            padding: "2px 8px",
            borderRadius: "12px",
            backgroundColor: "#FEF3C7",
            color: "#92400E",
            border: "1px solid #FDE68A"
          }}
        >
          <Clock size={11} />
          <span>PENDING</span>
        </span>
      );
    }
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          fontSize: "11px",
          fontWeight: 700,
          padding: "2px 8px",
          borderRadius: "12px",
          backgroundColor: "#EFF6FF",
          color: "#1D4ED8",
          border: "1px solid #BFDBFE"
        }}
      >
        <Send size={11} />
        <span>SENT</span>
      </span>
    );
  };

  return (
    <div
      style={{
        backgroundColor: "#FFFFFF",
        borderRadius: "14px",
        border: "1px solid #E2E8F0",
        padding: "20px 24px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
        display: "flex",
        flexDirection: "column",
        gap: "16px"
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
              Round {roundNumber} Message Dispatch & Delivery History
            </h3>
            {isCompleted && (
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "10px",
                  backgroundColor: "#DCFCE7",
                  color: "#166534",
                  border: "1px solid #BBF7D0"
                }}
              >
                COMPLETED
              </span>
            )}
          </div>
          <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748B" }}>
            Live delivery logs, channel status, and failure tracking for Round {roundNumber}.
          </p>
        </div>

        {failedCount > 0 && onRetryFailed && (
          <button
            type="button"
            onClick={onRetryFailed}
            disabled={retrying}
            style={{
              padding: "7px 14px",
              borderRadius: "8px",
              backgroundColor: "#DC2626",
              color: "#FFFFFF",
              border: "none",
              fontSize: "12px",
              fontWeight: 600,
              cursor: retrying ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "0 2px 4px rgba(220,38,38,0.2)"
            }}
          >
            {retrying ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Retrying Dispatches...</span>
              </>
            ) : (
              <>
                <RotateCcw size={13} />
                <span>Retry Failed Messages ({failedCount})</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
        <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderRadius: "8px", border: "1px solid #E2E8F0" }}>
          <div style={{ fontSize: "11px", color: "#64748B" }}>Total Dispatched</div>
          <div style={{ fontSize: "16px", fontWeight: 700, color: "#0F172A", marginTop: "2px" }}>
            {history.length}
          </div>
        </div>

        <div style={{ backgroundColor: "#F0FDF4", padding: "10px 14px", borderRadius: "8px", border: "1px solid #BBF7D0" }}>
          <div style={{ fontSize: "11px", color: "#166534" }}>Delivered</div>
          <div style={{ fontSize: "16px", fontWeight: 700, color: "#166534", marginTop: "2px" }}>
            {deliveredCount}
          </div>
        </div>

        <div style={{ backgroundColor: "#FEF2F2", padding: "10px 14px", borderRadius: "8px", border: "1px solid #FECACA" }}>
          <div style={{ fontSize: "11px", color: "#991B1B" }}>Failed</div>
          <div style={{ fontSize: "16px", fontWeight: 700, color: "#991B1B", marginTop: "2px" }}>
            {failedCount}
          </div>
        </div>

        <div style={{ backgroundColor: "#EFF6FF", padding: "10px 14px", borderRadius: "8px", border: "1px solid #BFDBFE" }}>
          <div style={{ fontSize: "11px", color: "#1D4ED8" }}>Delivery Success Rate</div>
          <div style={{ fontSize: "16px", fontWeight: 700, color: "#1D4ED8", marginTop: "2px" }}>
            {history.length > 0 ? `${Math.round((deliveredCount / history.length) * 100)}%` : "0%"}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          alignItems: "center",
          flexWrap: "wrap",
          backgroundColor: "#F8FAFC",
          padding: "10px 14px",
          borderRadius: "8px",
          border: "1px solid #E2E8F0"
        }}
      >
        <div style={{ position: "relative", minWidth: "220px", flex: "1 1 220px" }}>
          <Search
            size={14}
            color="#94A3B8"
            style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by recipient name, phone, subject..."
            style={{
              width: "100%",
              padding: "6px 10px 6px 30px",
              borderRadius: "6px",
              border: "1px solid #CBD5E1",
              fontSize: "12px",
              boxSizing: "border-box",
              outline: "none"
            }}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: "6px 10px",
            borderRadius: "6px",
            border: "1px solid #CBD5E1",
            fontSize: "12px",
            backgroundColor: "#fff",
            color: "#334155"
          }}
        >
          <option value="ALL">All Delivery Statuses</option>
          <option value="DELIVERED">Delivered</option>
          <option value="SENT">Sent</option>
          <option value="FAILED">Failed</option>
          <option value="PENDING">Pending</option>
        </select>

        <div style={{ fontSize: "12px", color: "#64748B", marginLeft: "auto" }}>
          Showing <strong>{filteredHistory.length}</strong> of {history.length}
        </div>
      </div>

      {/* History Table */}
      <div
        style={{
          border: "1px solid #E2E8F0",
          borderRadius: "10px",
          overflow: "hidden"
        }}
      >
        <div style={{ overflowX: "auto", maxHeight: "480px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569" }}>
                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Recipient</th>
                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Contact Info</th>
                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Subject</th>
                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Channel</th>
                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Status</th>
                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "36px 16px", color: "#64748B" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                      <AlertCircle size={24} color="#94A3B8" />
                      <strong style={{ fontSize: "13.5px", color: "#334155" }}>No Dispatch Records Found</strong>
                      <p style={{ margin: 0, fontSize: "12px" }}>
                        {history.length === 0
                          ? `Messages for Round ${roundNumber} have not been dispatched yet. Switch to the Composer tab to send.`
                          : "No records matched your search or status filter."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                    <td style={{ padding: "10px 14px", fontWeight: 600, color: "#0F172A" }}>
                      {item.leadName || `Lead #${item.leadId}`}
                    </td>

                    <td style={{ padding: "10px 14px", color: "#334155" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <Phone size={11} color="#059669" />
                          <span>{item.mobile || "—"}</span>
                        </span>
                        {item.email && item.email !== "—" && (
                          <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#64748B" }}>
                            <Mail size={11} />
                            <span>{item.email}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    <td style={{ padding: "10px 14px", color: "#334155", maxWidth: "220px" }}>
                      <div
                        style={{
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis"
                        }}
                        title={item.subject}
                      >
                        {item.subject || "Round Outreach"}
                      </div>
                      {item.attachmentCount > 0 && (
                        <div style={{ display: "flex", alignItems: "center", gap: "3px", fontSize: "10.5px", color: "#2563EB", marginTop: "2px" }}>
                          <Paperclip size={10} />
                          <span>{item.attachmentCount} attachment(s)</span>
                        </div>
                      )}
                    </td>

                    <td style={{ padding: "10px 14px", color: "#475569" }}>
                      <span
                        style={{
                          fontSize: "10.5px",
                          fontWeight: 600,
                          padding: "2px 6px",
                          borderRadius: "6px",
                          backgroundColor: "#F1F5F9"
                        }}
                      >
                        {item.channel || "WHATSAPP"}
                      </span>
                    </td>

                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        {renderStatusBadge(item.status)}
                        {item.failureReason && (
                          <span
                            style={{
                              fontSize: "10.5px",
                              color: "#DC2626",
                              maxWidth: "200px",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis"
                            }}
                            title={item.failureReason}
                          >
                            {item.failureReason}
                          </span>
                        )}
                      </div>
                    </td>

                    <td style={{ padding: "10px 14px", color: "#64748B", fontSize: "11.5px" }}>
                      {item.sentAt
                        ? new Date(item.sentAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
