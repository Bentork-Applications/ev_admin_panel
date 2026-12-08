import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  X,
  Bell,
  User,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  AlertCircle
} from 'lucide-react';
import { crmService } from "../../services/crmService";
import {
  formatFollowUpDate,
  formatFollowUpTime
} from "../../utils/sequentialScheduleUtils";
import { safeDecodeJwt } from "../../utils/jwtUtils";

export const NotificationPanel = ({
  isOpen,
  onClose,
  onSelectActivity,
  onReschedule,
  onComplete,
  refreshTrigger
}) => {
  const [filter, setFilter] = useState("all"); // "all", "crm_alerts", "overdue", "today", "upcoming"
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Extract authenticated adminId and role from JWT token or localStorage (never hardcode fallback ID)
  const token = localStorage.getItem("token");
  const userRole = (localStorage.getItem("userRole") || "").toUpperCase();
  const isAdminUser = ["ADMIN", "SUPER_ADMIN", "ADMINISTRATOR"].includes(userRole);
  const decodedToken = useMemo(() => safeDecodeJwt(token), [token]);
  const adminId = useMemo(() => {
    return (
      localStorage.getItem("adminId") ||
      localStorage.getItem("userId") ||
      decodedToken?.adminId ||
      decodedToken?.userId ||
      decodedToken?.id ||
      decodedToken?.subId ||
      null
    );
  }, [decodedToken]);

  // Load scheduled calls, follow-ups, and admin notifications (for ADMIN only) from backend
  const fetchScheduledNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch overdue, today, upcoming follow-ups, and admin notifications (ADMIN only) in parallel
      const [overdueRes, todayRes, upcomingRes, adminNotifRes] = await Promise.all([
        crmService.getFollowUps("overdue", 0, 30).catch(() => ({ content: [] })),
        crmService.getFollowUps("today", 0, 30).catch(() => ({ content: [] })),
        crmService.getFollowUps("upcoming", 0, 30).catch(() => ({ content: [] })),
        isAdminUser
          ? crmService.getMyAdminNotifications(adminId).catch(() => [])
          : Promise.resolve([])
      ]);

      const overdueItems = (Array.isArray(overdueRes?.content) ? overdueRes.content : []).map(
        (item) => ({ ...item, notificationBucket: "overdue", isActivity: true })
      );
      const todayItems = (Array.isArray(todayRes?.content) ? todayRes.content : []).map(
        (item) => ({ ...item, notificationBucket: "today", isActivity: true })
      );
      const upcomingItems = (Array.isArray(upcomingRes?.content) ? upcomingRes.content : []).map(
        (item) => ({ ...item, notificationBucket: "upcoming", isActivity: true })
      );

      // Process Admin Notifications from GET /api/admin/notifications/my
      const rawAdminNotifs = Array.isArray(adminNotifRes) ? adminNotifRes : [];
      const adminItems = rawAdminNotifs.map((n) => {
        const isCrmLost = [
          "CRM_LEAD_LOST_REQUEST",
          "CRM_LEAD_LOST_APPROVED",
          "CRM_LEAD_LOST_REVOKED",
          "CRM_OPP_LOST_REQUEST",
          "CRM_OPP_LOST_APPROVED",
          "CRM_OPP_LOST_REVOKED"
        ].includes(n.type);

        return {
          id: `admin_notif_${n.id}`,
          rawId: n.id,
          isAdminNotification: true,
          type: n.type,
          subject: n.message || n.title || "CRM Admin Notification",
          message: n.message,
          isRead: Boolean(n.read ?? n.isRead),
          isCrmLost,
          notificationBucket: isCrmLost ? "crm_lost" : "admin",
          createdAt: n.createdAt
        };
      });

      // Filter unread admin notifications
      const unreadAdminItems = adminItems.filter((n) => !n.isRead);

      // Merge and deduplicate by unique notification ID
      const seen = new Set();
      const combined = [];
      [...unreadAdminItems, ...overdueItems, ...todayItems, ...upcomingItems].forEach((item) => {
        if (!seen.has(item.id) && item.status !== "completed") {
          seen.add(item.id);
          combined.push(item);
        }
      });

      setNotifications(combined);
    } catch (err) {
      console.error("Failed to load scheduled notifications:", err);
      setError("Failed to load notifications from server");
    } finally {
      setLoading(false);
    }
  }, [adminId, isAdminUser]);

  useEffect(() => {
    if (isOpen) {
      fetchScheduledNotifications();
    }
  }, [isOpen, refreshTrigger, fetchScheduledNotifications]);

  const [dismissedIds, setDismissedIds] = useState(() => {
    try {
      const saved = localStorage.getItem("crm_dismissed_notifications");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleDismiss = (id, e) => {
    e?.stopPropagation();
    const updated = [...dismissedIds, id];
    setDismissedIds(updated);
    try {
      localStorage.setItem("crm_dismissed_notifications", JSON.stringify(updated));
    } catch (err) {
      console.warn("Could not save dismissed notifications:", err);
    }
  };

  // Mark Admin Notification as Read (PUT /api/admin/notifications/mark-read/{id})
  const handleMarkAsRead = async (item, e) => {
    e?.stopPropagation();
    if (item.isAdminNotification && item.rawId) {
      try {
        await crmService.markAdminNotificationRead(item.rawId);
      } catch (err) {
        console.warn("Could not mark notification as read on backend:", err);
      }
    }
    handleDismiss(item.id, e);
  };

  const handleSnooze = async (item, hours = 1, e) => {
    e?.stopPropagation();
    try {
      const now = new Date();
      now.setHours(now.getHours() + hours);
      const newDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const newTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      await crmService.rescheduleActivity(item.id, {
        newFollowUpDate: newDate,
        newFollowUpTime: newTime,
        reason: "Snoozed from reminder center"
      });
      await fetchScheduledNotifications();
    } catch (err) {
      console.error("Failed to snooze follow-up:", err);
      setError(err?.message || "Failed to snooze follow-up on server");
    }
  };

  // Filtered list according to tab inside notification panel
  const displayedNotifications = useMemo(() => {
    const active = notifications.filter((n) => !dismissedIds.includes(n.id));
    if (filter === "crm_alerts") return active.filter((n) => n.isAdminNotification || n.notificationBucket === "crm_lost");
    if (filter === "overdue") return active.filter((n) => n.notificationBucket === "overdue");
    if (filter === "today") return active.filter((n) => n.notificationBucket === "today");
    if (filter === "upcoming") return active.filter((n) => n.notificationBucket === "upcoming");
    return active;
  }, [filter, notifications, dismissedIds]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.45)",
        backdropFilter: "blur(2px)",
        display: "flex",
        justifyContent: "flex-end",
        zIndex: 1200
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          height: "100vh",
          backgroundColor: "#ffffff",
          boxShadow: "-10px 0 25px -5px rgba(0, 0, 0, 0.15)",
          display: "flex",
          flexDirection: "column",
          animation: "slideInRight 0.25s ease-out"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes slideInRight {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `}</style>

        {/* Panel Header */}
        <div
          style={{
            padding: "18px 20px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#F8FAFC"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                backgroundColor: "#EFF6FF",
                color: "#2563EB",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <Bell size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                Scheduled Reminders
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748B" }}>
                {notifications.length} active follow-up{notifications.length === 1 ? "" : "s"} & call{notifications.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              onClick={fetchScheduledNotifications}
              disabled={loading}
              title="Refresh notifications"
              style={{
                background: "none",
                border: "none",
                color: "#64748B",
                cursor: "pointer",
                padding: "6px"
              }}
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={onClose}
              style={{
                background: "none",
                border: "none",
                color: "#94A3B8",
                cursor: "pointer",
                padding: "6px"
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Notification Filter Pills */}
        <div
          style={{
            display: "flex",
            gap: "6px",
            padding: "12px 20px",
            borderBottom: "1px solid #F1F5F9",
            backgroundColor: "#ffffff",
            overflowX: "auto"
          }}
        >
          {[
            { id: "all", label: `All (${notifications.length})` },
            {
              id: "crm_alerts",
              label: `CRM Alerts (${notifications.filter((n) => n.isAdminNotification || n.notificationBucket === "crm_lost").length})`,
              isWarning: true
            },
            {
              id: "overdue",
              label: `Overdue (${notifications.filter((n) => n.notificationBucket === "overdue").length})`,
              isDanger: true
            },
            {
              id: "today",
              label: `Due Today (${notifications.filter((n) => n.notificationBucket === "today").length})`
            },
            {
              id: "upcoming",
              label: `Upcoming (${notifications.filter((n) => n.notificationBucket === "upcoming").length})`
            }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              style={{
                padding: "6px 12px",
                borderRadius: "20px",
                border: "none",
                fontSize: "12px",
                fontWeight: filter === tab.id ? 700 : 500,
                backgroundColor:
                  filter === tab.id
                    ? tab.isDanger
                      ? "#FEE2E2"
                      : tab.isWarning
                        ? "#FEF3C7"
                        : "#2563EB"
                    : "#F1F5F9",
                color:
                  filter === tab.id
                    ? tab.isDanger
                      ? "#B91C1C"
                      : tab.isWarning
                        ? "#92400E"
                        : "#ffffff"
                    : "#475569",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.15s ease"
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Notification List Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 0", color: "#64748B", fontSize: "13px" }}>
              <RefreshCw size={24} className="animate-spin" style={{ margin: "0 auto 10px" }} />
              <div>Checking schedule...</div>
            </div>
          ) : error ? (
            <div
              style={{
                padding: "12px",
                borderRadius: "8px",
                backgroundColor: "#FEF2F2",
                color: "#991B1B",
                fontSize: "12px"
              }}
            >
              {error}
            </div>
          ) : displayedNotifications.length === 0 ? (
            <div style={{ textAlign: "center", padding: "60px 20px", color: "#94A3B8" }}>
              <CheckCircle2 size={36} color="#CBD5E1" style={{ margin: "0 auto 12px" }} />
              <div style={{ fontSize: "14px", fontWeight: 600, color: "#1E293B", marginBottom: "4px" }}>
                All Caught Up!
              </div>
              <p style={{ fontSize: "12px", color: "#64748B", margin: 0 }}>
                {filter === "overdue"
                  ? "No overdue follow-ups."
                  : filter === "today"
                    ? "No more follow-ups due today."
                    : "No scheduled calls or follow-ups matching this filter."}
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {displayedNotifications.map((item) => {
                if (item.isAdminNotification) {
                  const isLostReq = item.type === "CRM_LEAD_LOST_REQUEST" || item.type === "CRM_OPP_LOST_REQUEST";
                  const isLostApproved = item.type === "CRM_LEAD_LOST_APPROVED" || item.type === "CRM_OPP_LOST_APPROVED";

                  return (
                    <div
                      key={item.id}
                      style={{
                        padding: "14px",
                        borderRadius: "12px",
                        border: isLostReq ? "1.5px solid #FCA5A5" : isLostApproved ? "1.5px solid #86EFAC" : "1.5px solid #FDE68A",
                        backgroundColor: isLostReq ? "#FFF5F5" : isLostApproved ? "#F0FDF4" : "#FFFDF5",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                        transition: "all 0.15s ease"
                      }}
                    >
                      {/* Top Row: Type Tag & Time */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "6px",
                            backgroundColor: isLostReq ? "#FEE2E2" : isLostApproved ? "#DCFCE7" : "#FEF3C7",
                            color: isLostReq ? "#B91C1C" : isLostApproved ? "#15803D" : "#B45309"
                          }}
                        >
                          {item.type === "CRM_LEAD_LOST_REQUEST"
                            ? "⚠️ LEAD LOST REQUEST"
                            : item.type === "CRM_LEAD_LOST_APPROVED"
                              ? "✅ LEAD LOST APPROVED"
                              : item.type === "CRM_LEAD_LOST_REVOKED"
                                ? "🔄 LEAD LOST REVOKED"
                                : item.type === "CRM_OPP_LOST_REQUEST"
                                  ? "⚠️ OPP LOST REQUEST"
                                  : item.type === "CRM_OPP_LOST_APPROVED"
                                    ? "✅ OPP LOST APPROVED"
                                    : item.type === "CRM_OPP_LOST_REVOKED"
                                      ? "🔄 OPP LOST REVOKED"
                                      : "🔔 CRM ALERT"}
                        </span>

                        <span style={{ fontSize: "11px", color: "#64748B" }}>
                          {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                        </span>
                      </div>

                      {/* Notification Message */}
                      <div style={{ fontWeight: 600, color: "#0F172A", fontSize: "13px", marginBottom: "8px", lineHeight: 1.45 }}>
                        {item.message || item.subject}
                      </div>

                      {/* Bottom Action Row: Mark as Read */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          alignItems: "center",
                          gap: "8px",
                          paddingTop: "6px",
                          borderTop: "1px dashed #E2E8F0"
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(item, e)}
                          title="Mark this notification as read"
                          style={{
                            padding: "4px 10px",
                            borderRadius: "6px",
                            border: "1px solid #BBF7D0",
                            backgroundColor: "#F0FDF4",
                            color: "#16A34A",
                            fontSize: "11px",
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px"
                          }}
                        >
                          <CheckCircle2 size={12} />
                          <span>Mark as Read</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                const isOverdue = item.notificationBucket === "overdue";
                const isToday = item.notificationBucket === "today";

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      onSelectActivity?.(item);
                      onClose();
                    }}
                    style={{
                      padding: "14px",
                      borderRadius: "12px",
                      border: isOverdue
                        ? "1.5px solid #FCA5A5"
                        : isToday
                          ? "1.5px solid #FDE68A"
                          : "1px solid #E2E8F0",
                      backgroundColor: isOverdue ? "#FFF5F5" : isToday ? "#FFFDF5" : "#ffffff",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                  >
                    {/* Top Row: Type & Bucket Tag */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: "6px",
                          backgroundColor: isOverdue ? "#FEE2E2" : isToday ? "#FEF3C7" : "#EFF6FF",
                          color: isOverdue ? "#B91C1C" : isToday ? "#B45309" : "#1D4ED8"
                        }}
                      >
                        {isOverdue ? "⚠️ OVERDUE" : isToday ? "📅 TODAY" : "⏳ UPCOMING"}
                      </span>

                      <span style={{ fontSize: "12px", fontWeight: 700, color: isOverdue ? "#DC2626" : "#2563EB" }}>
                        {item.followUpTime ? String(item.followUpTime).substring(0, 5) : "--:--"}
                      </span>
                    </div>

                    {/* Subject Line */}
                    <div style={{ fontWeight: 600, color: "#0F172A", fontSize: "13px", marginBottom: "4px" }}>
                      {item.subject}
                    </div>

                    {/* Contact & Lead Info */}
                    <div style={{ fontSize: "12px", color: "#475569", marginBottom: "4px" }}>
                      {item.contactName && <span>Contact: <strong>{item.contactName}</strong></span>}
                      {item.contactPhone && (
                        <span style={{ marginLeft: "6px", color: "#2563EB" }}>({item.contactPhone})</span>
                      )}
                    </div>
                    {item.leadTitle && (
                      <div style={{ fontSize: "11px", color: "#64748B", marginBottom: "6px" }}>
                        Lead: <strong>{item.leadTitle}</strong>
                      </div>
                    )}

                    {/* Assigned Name & Date */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "11px",
                        color: "#64748B",
                        paddingTop: "6px",
                        borderTop: "1px dashed #E2E8F0"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <User size={12} color="#64748B" />
                        <span>Assigned: <strong>{item.performedByAdminName || "Unassigned"}</strong></span>
                      </div>

                      <span>
                        {item.followUpDate ? (
                          `${formatFollowUpDate(item.followUpDate)}${item.followUpTime ? ` @ ${formatFollowUpTime(item.followUpTime)}` : ""}`
                        ) : (
                          "Not Scheduled"
                        )}
                      </span>
                    </div>

                    {/* Quick Action Buttons */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        alignItems: "center",
                        gap: "6px",
                        marginTop: "10px"
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={(e) => handleDismiss(item.id, e)}
                        title="Dismiss reminder"
                        style={{
                          padding: "4px 8px",
                          borderRadius: "6px",
                          border: "1px solid #E2E8F0",
                          backgroundColor: "#F8FAFC",
                          color: "#64748B",
                          fontSize: "11px",
                          fontWeight: 500,
                          cursor: "pointer"
                        }}
                      >
                        Dismiss
                      </button>

                      <button
                        onClick={(e) => handleSnooze(item, 1, e)}
                        title="Snooze for 1 hour"
                        style={{
                          padding: "4px 8px",
                          borderRadius: "6px",
                          border: "1px solid #CBD5E1",
                          backgroundColor: "#ffffff",
                          color: "#334155",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        Snooze (1h)
                      </button>

                      <button
                        onClick={() => {
                          onReschedule?.(item);
                          onClose();
                        }}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "6px",
                          border: "1px solid #CBD5E1",
                          backgroundColor: "#ffffff",
                          color: "#334155",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        Reschedule
                      </button>

                      <button
                        onClick={() => {
                          onComplete?.(item);
                          onClose();
                        }}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "6px",
                          border: "none",
                          backgroundColor: "#16A34A",
                          color: "#ffffff",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
