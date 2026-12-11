/* eslint-disable react-refresh/only-export-components */
import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  X,
  Building,
  User,
  Plus,
  CheckCircle2,
  AlertCircle,
  Truck,
  Phone,
  Calendar,
  Clock,
  Edit2,
  Trash2,
  Save
} from 'lucide-react';
import { crmService } from "../../services/crmService";
import { orderService } from "../../services/orderService";
import { useNavigate } from "react-router-dom";
import { OpportunityStageBadge, QuotationStatusBadge } from "./CrmBadge";
import { ActivityTimeline } from "./ActivityTimeline";
import { CreateOrderTrackingModal } from "./CreateOrderTrackingModal";
import { formatFollowUpDate } from "../../utils/sequentialScheduleUtils";
import { extractRoleFromToken } from "../../utils/jwtUtils";

const STAGES = [
  { id: "QUALIFIED", label: "Qualified", probability: 20 },
  { id: "REQUIREMENT", label: "Requirement", probability: 40 },
  { id: "PROPOSAL", label: "Proposal", probability: 60 },
  { id: "NEGOTIATION", label: "Negotiation", probability: 80 },
  { id: "WON", label: "Won", probability: 100 },
  { id: "LOST", label: "Lost", probability: 0 }
];

export const LOST_REASONS = [
  "Price too high",
  "Competitor selected",
  "Requirement cancelled",
  "No response",
  "Not interested",
  "Budget issue",
  "Wrong requirement",
  "Other"
];

export const formatINR = (amount) => {
  if (amount == null || amount === "" || isNaN(Number(amount))) return "₹0";
  const num = Number(amount);
  return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 2 });
};

export const formatCloseDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleString("en-GB", { month: "short" });
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return "—";
  }
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return String(dateStr);
  }
};

export const OpportunityDetailDrawer = ({
  opportunityId,
  isOpen,
  onClose,
  onOpportunityUpdated,
  onOpenQuotationBuilder,
  showToast,
  initialOpp = null,
  initialActivities = []
}) => {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  const jwtRole = extractRoleFromToken(token);
  const storedRole = typeof localStorage !== "undefined" ? localStorage.getItem("userRole") : "";
  const userRole = (jwtRole || storedRole || "").toUpperCase();
  const isAdmin = ["ADMIN", "SUPER_ADMIN", "ADMINISTRATOR"].includes(userRole);
  // Approve Lost and Revoke Lost actions are restricted ONLY to Administrator (ADMIN)
  const isReviewAdmin = isAdmin;

  const [opp, setOpp] = useState(initialOpp);
  const [quotations, setQuotations] = useState([]);
  const [activities, setActivities] = useState(initialActivities);
  const [loading, setLoading] = useState(opportunityId && !initialOpp);
  const [updatingStage, setUpdatingStage] = useState(false);
  const navigate = useNavigate();

  // Lost Reason Modal State
  const [showLostModal, setShowLostModal] = useState(false);
  const [selectedLostReason, setSelectedLostReason] = useState("Price too high");
  const [customLostReason, setCustomLostReason] = useState("");

  // Order Tracking Modal State (Requirement 8)
  const [showOrderTrackingModal, setShowOrderTrackingModal] = useState(false);

  // Edit & Delete Opportunity State
  const [isEditingOpp, setIsEditingOpp] = useState(false);
  const [savingOppEdit, setSavingOppEdit] = useState(false);
  const [oppEditForm, setOppEditForm] = useState({
    title: "",
    value: "",
    probability: "",
    expectedCloseDate: "",
    notes: ""
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingOpp, setDeletingOpp] = useState(false);

  const isOppDeleteLocked = Boolean(
    opp && (String(opp.stage || "").toUpperCase() === "WON" || opp.linkedOrderId != null)
  );

  const handleStartOppEdit = () => {
    if (!opp) return;
    setOppEditForm({
      title: opp.title || "",
      value: opp.value != null ? String(opp.value) : "",
      probability: opp.probability != null ? String(opp.probability) : "",
      expectedCloseDate: opp.expectedCloseDate ? String(opp.expectedCloseDate).slice(0, 10) : "",
      notes: opp.notes || ""
    });
    setIsEditingOpp(true);
  };

  const handleSaveOppEdit = async (e) => {
    e?.preventDefault();
    if (!oppEditForm.title.trim()) {
      showToast?.("Opportunity title is required", "error");
      return;
    }
    setSavingOppEdit(true);
    try {
      const parsedVal = oppEditForm.value !== "" ? parseFloat(oppEditForm.value) : undefined;
      const parsedProb = oppEditForm.probability !== "" ? parseInt(oppEditForm.probability, 10) : undefined;
      await crmService.updateOpportunity(opportunityId, {
        title: oppEditForm.title.trim(),
        value: parsedVal !== undefined && !Number.isNaN(parsedVal) ? parsedVal : undefined,
        probability: parsedProb !== undefined && !Number.isNaN(parsedProb) ? parsedProb : undefined,
        expectedCloseDate: oppEditForm.expectedCloseDate || undefined,
        notes: oppEditForm.notes.trim() || undefined
      });
      showToast?.("Opportunity updated successfully", "success");
      setIsEditingOpp(false);
      await fetchOpportunityDetails();
      onOpportunityUpdated?.();
    } catch (err) {
      showToast?.(err?.message || "Failed to update opportunity", "error");
    } finally {
      setSavingOppEdit(false);
    }
  };

  const handleDeleteOpp = async () => {
    if (!opportunityId || isOppDeleteLocked) return;
    setDeletingOpp(true);
    try {
      await crmService.deleteOpportunity(opportunityId);
      showToast?.("Opportunity deleted successfully", "success");
      setShowDeleteConfirm(false);
      onOpportunityUpdated?.();
      onClose?.();
    } catch (err) {
      const msg = err?.status === 409
        ? (err?.message || "Won or order-linked opportunities cannot be deleted.")
        : (err?.message || "Failed to delete opportunity");
      showToast?.(msg, "error");
    } finally {
      setDeletingOpp(false);
    }
  };

  // Seamless Won -> Order Tracking Workflow (Opens existing Order Tracking stage directly)
  const handleOpenOrderTracking = async () => {
    setUpdatingStage(true);
    try {
      let orderId = opp?.linkedOrderId || opp?.orderId || opp?.associatedOrderId;

      if (!orderId) {
        try {
          const cached = orderService.getCachedOrders();
          const match = cached.find((o) =>
            (opp?.companyName && (o.companyName === opp.companyName || o.customerName === opp.companyName)) ||
            (opp?.contactPhone && o.mobileNumber === opp.contactPhone) ||
            (opp?.contactEmail && (o.customerEmail === opp.contactEmail || o.email === opp.contactEmail))
          );
          if (match) orderId = match.id || match.orderNumber;
        } catch {
          // ignore cache lookup
        }
      }

      if (!orderId) {
        const contactPerson = (opp?.contactName || opp?.companyName || "").trim();
        const rawPhone = (opp?.contactPhone || "").trim().replace(/[\s-]/g, "");
        const invoiceAmount = Number(opp?.value);

        if (!contactPerson) {
          showToast?.("Cannot create order: Customer or Contact name is required.", "error");
          return;
        }
        if (!rawPhone || !/^(?:\+?91)?[0-9]{10}$/.test(rawPhone)) {
          showToast?.("Cannot create order: A valid 10-digit contact phone number is required.", "error");
          return;
        }
        if (!Number.isFinite(invoiceAmount) || invoiceAmount <= 0) {
          showToast?.("Cannot create order: Opportunity value must be greater than ₹0.", "error");
          return;
        }

        const orderPayload = {
          customerName: contactPerson,
          companyName: opp?.companyName || null,
          mobileNumber: rawPhone,
          customerEmail: (opp?.contactEmail || "").trim() || null,
          piNumber: `PI-${Date.now().toString().slice(-6)}`,
          expectedDeliveryDate: opp?.expectedCloseDate || new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
          totalInvoiceAmount: invoiceAmount,
          receivedAmount: 0,
          priority: "medium",
          orderItems: [
            {
              productDetails: opp?.title || opp?.notes || "EV Battery Pack",
              quantity: 1,
              project: "EV Battery"
            }
          ],
          orderStatus: "sales_registered"
        };

        try {
          const created = await orderService.salesCreateOrder(orderPayload);
          if (created) {
            orderId = created.id || created.orderNumber;
          }
        } catch (createErr) {
          showToast?.(createErr?.message || "Failed to register order. Please check opportunity details.", "error");
          return;
        }
      }

      if (orderId) {
        navigate(`/dashboard/orders?orderId=${orderId}`, { state: { orderId } });
      } else {
        navigate("/dashboard/orders");
      }
      onClose?.();
    } catch (err) {
      console.error("Failed to open order tracking:", err);
      navigate("/dashboard/orders");
      onClose?.();
    } finally {
      setUpdatingStage(false);
    }
  };

  const fetchOpportunityDetails = useCallback(async () => {
    if (!opportunityId) return;
    setLoading(true);
    try {
      const [oppData, quotesData, actsData] = await Promise.all([
        crmService.getOpportunityById(opportunityId),
        crmService.getQuotationsForOpportunity(opportunityId).catch(() => []),
        crmService.getActivitiesForOpportunity(opportunityId).catch(() => [])
      ]);
      setOpp(oppData);
      setQuotations(Array.isArray(quotesData) ? quotesData : []);

      let allActs = Array.isArray(actsData) ? actsData : [];
      if (oppData?.leadId) {
        try {
          const leadActs = await crmService.getActivitiesForLead(oppData.leadId).catch(() => []);
          if (Array.isArray(leadActs) && leadActs.length > 0) {
            const existingIds = new Set(allActs.map((a) => a.id));
            const uniqueLeadActs = leadActs.filter((a) => !existingIds.has(a.id));
            allActs = [...allActs, ...uniqueLeadActs];
          }
        } catch {
          // ignore lead acts error
        }
      }
      setActivities(allActs);
    } catch (err) {
      console.error("Error fetching opportunity details:", err);
      showToast?.(err.message || "Failed to load opportunity details", "error");
    } finally {
      setLoading(false);
    }
  }, [opportunityId, showToast]);

  useEffect(() => {
    if (isOpen && opportunityId) {
      fetchOpportunityDetails();
    }
  }, [isOpen, opportunityId, fetchOpportunityDetails]);

  // Requirement 4: Call Log History extracted from activities
  const callHistoryList = useMemo(() => {
    if (!activities || !Array.isArray(activities)) return [];
    return activities
      .filter((a) => {
        const type = (a.activityType || "").toLowerCase();
        const sub = (a.subject || "").toLowerCase();
        return type === "call" || type.includes("call") || sub.includes("call");
      })
      .sort((a, b) => new Date(b.activityDate || b.createdAt || 0) - new Date(a.activityDate || a.createdAt || 0));
  }, [activities]);

  if (!isOpen) return null;

  const currentStage = (opp?.stage || "QUALIFIED").toUpperCase();
  const dealValue = Number(opp?.value) || 0;
  const probability = opp?.probability != null && !isNaN(Number(opp.probability)) ? Number(opp.probability) : 0;
  const oppIdDisplay = opp?.opportunityNumber || (opp?.id ? `OPP-${opp.id.toString().padStart(3, "0")}` : "—");
  const ownerName = opp?.ownerAdminName || opp?.owner || "Unassigned";

  const handleStageChange = async (targetStage, reason = null) => {
    if (targetStage === "LOST" && !reason) {
      setSelectedLostReason("Price too high");
      setCustomLostReason("");
      setShowLostModal(true);
      return;
    }

    setUpdatingStage(true);
    try {
      await crmService.updateOpportunityStage(opportunityId, {
        stage: targetStage,
        lostReason: reason || null
      });
      showToast?.(`Stage updated to ${targetStage}`, "success");
      await fetchOpportunityDetails();
      onOpportunityUpdated?.();
      setShowLostModal(false);
      if (targetStage === "WON") {
        await handleOpenOrderTracking();
      }
    } catch (err) {
      console.error("Error updating stage:", err);
      showToast?.(err.message || "Invalid stage transition", "error");
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleConfirmLost = async () => {
    const trimmedCustom = customLostReason.trim();
    const finalReason = selectedLostReason === "Other"
      ? (trimmedCustom || "Other")
      : (selectedLostReason || "Price too high");

    if (selectedLostReason === "Other" && !trimmedCustom) {
      showToast?.("Please enter a specific lost reason", "error");
      return;
    }

    setUpdatingStage(true);
    try {
      await crmService.requestOpportunityLost(opportunityId, {
        reason: finalReason,
        lostReason: finalReason,
        lost_reason: finalReason,
        notes: trimmedCustom,
        lostNotes: trimmedCustom
      });
      try {
        await crmService.logActivity({
          opportunityId,
          activityType: "note",
          subject: "Opportunity Lost Request Submitted",
          notes: `[Lost Reason: ${finalReason}] ${trimmedCustom ? `Notes: ${trimmedCustom}` : ""}`
        });
      } catch (actErr) {
        console.warn("Failed to log lost activity:", actErr);
      }
      showToast?.("Lost Request submitted for admin review", "success");
      setShowLostModal(false);
      await fetchOpportunityDetails();
      onOpportunityUpdated?.();
    } catch (err) {
      console.error("Error submitting opportunity lost request:", err);
      showToast?.(err.message || "Failed to submit lost request", "error");
    } finally {
      setUpdatingStage(false);
    }
  };

  const currentStageIndex = STAGES.findIndex((s) => s.id === currentStage);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.4)",
        backdropFilter: "blur(4px)",
        zIndex: 1200,
        display: "flex",
        justifyContent: "flex-end"
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "640px",
          height: "100%",
          backgroundColor: "#ffffff",
          boxShadow: "-10px 0 30px rgba(0, 0, 0, 0.15)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          animation: "slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1)"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid #F3F4F6",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "sticky",
            top: 0,
            backgroundColor: "#ffffff",
            zIndex: 10
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#10B981" }}>
                {oppIdDisplay}
              </span>
              {opp && <OpportunityStageBadge stage={opp.stage} />}
            </div>
            <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#111827" }}>
              {opp?.title || "Opportunity Details"}
            </h3>
            {/* Requirement 1: Company Name */}
            {opp?.companyName && (
              <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12.5px", fontWeight: 600, color: "#1E3A8A", marginTop: "3px" }}>
                <Building size={14} color="#2563EB" />
                <span>{opp.companyName}</span>
                {opp.contactName && <span style={{ color: "#64748B", fontWeight: 400 }}>• Contact: {opp.contactName}</span>}
              </div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {opp && (
              <>
                <button
                  type="button"
                  title="Edit Opportunity"
                  onClick={handleStartOppEdit}
                  style={{
                    background: "#EFF6FF",
                    border: "1px solid #BFDBFE",
                    color: "#2563EB",
                    cursor: "pointer",
                    padding: "6px 8px",
                    borderRadius: "6px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "12px",
                    fontWeight: 600
                  }}
                >
                  <Edit2 size={13} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  disabled={isOppDeleteLocked}
                  title={isOppDeleteLocked ? "Won or order-linked opportunities cannot be deleted" : "Delete Opportunity"}
                  onClick={() => !isOppDeleteLocked && setShowDeleteConfirm(true)}
                  style={{
                    background: isOppDeleteLocked ? "#F3F4F6" : "#FEF2F2",
                    border: `1px solid ${isOppDeleteLocked ? "#E5E7EB" : "#FECACA"}`,
                    color: isOppDeleteLocked ? "#9CA3AF" : "#DC2626",
                    cursor: isOppDeleteLocked ? "not-allowed" : "pointer",
                    padding: "6px 8px",
                    borderRadius: "6px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "12px",
                    fontWeight: 600
                  }}
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              </>
            )}
            <button
              onClick={onClose}
              style={{
                background: "none",
                border: "none",
                color: "#9CA3AF",
                cursor: "pointer",
                padding: "6px",
                borderRadius: "6px"
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#6B7280" }}>
            Loading opportunity...
          </div>
        ) : !opp ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#EF4444" }}>
            Opportunity not found
          </div>
        ) : (
          <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Visual Stage Pipeline Progression Bar (Requirement 5) */}
            <div
              style={{
                backgroundColor: "#F9FAFB",
                borderRadius: "12px",
                padding: "16px",
                border: "1px solid #E5E7EB"
              }}
            >
              <span style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#374151", marginBottom: "12px" }}>
                Pipeline Stage Progression: Qualified → Requirement → Proposal → Negotiation → Won / Lost
              </span>

              {/* Pipeline bar */}
              <div style={{ display: "flex", gap: "4px", borderRadius: "8px", overflow: "hidden", marginBottom: "14px" }}>
                {["QUALIFIED", "REQUIREMENT", "PROPOSAL", "NEGOTIATION", "WON"].map((stageKey, idx) => {
                  const stageObj = STAGES.find((s) => s.id === stageKey);
                  const isCurrent = currentStage === stageKey;
                  const isPassed = currentStageIndex > idx && currentStage !== "LOST";

                  let bg = "#E5E7EB";
                  let textColor = "#6B7280";
                  if (isCurrent) {
                    bg = "#10B981";
                    textColor = "#ffffff";
                  } else if (isPassed) {
                    bg = "#A7F3D0";
                    textColor = "#065F46";
                  }

                  return (
                    <div
                      key={stageKey}
                      style={{
                        flex: 1,
                        padding: "8px 4px",
                        textAlign: "center",
                        backgroundColor: bg,
                        color: textColor,
                        fontSize: "11px",
                        fontWeight: 600,
                        transition: "all 0.2s"
                      }}
                    >
                      {stageObj.label}
                    </div>
                  );
                })}
              </div>

              {/* Stage Transition Action Buttons */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                {currentStage === "WON" ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", flexWrap: "wrap", gap: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#16A34A", fontSize: "12px", fontWeight: 700 }}>
                      <CheckCircle2 size={16} color="#16A34A" />
                      <span>Opportunity Won & Successfully Closed</span>
                    </div>

                    {/* Requirement 8: Confirmed/Won -> Order Tracking */}
                    <button
                      type="button"
                      onClick={handleOpenOrderTracking}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 14px",
                        backgroundColor: "#16A34A",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "8px",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        cursor: "pointer"
                      }}
                    >
                      <Truck size={14} />
                      <span>Confirmed / Won → Order Tracking</span>
                    </button>
                  </div>
                ) : (currentStage === "LOST" || (opp?.lostApprovalStatus || "").toUpperCase() === "PENDING") ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#DC2626", fontSize: "12px", fontWeight: 700 }}>
                      <AlertCircle size={16} color="#DC2626" />
                      <span>
                        {(opp?.lostApprovalStatus || "").toUpperCase() === "PENDING" && currentStage !== "LOST"
                          ? "Pending Admin Lost Review"
                          : "Opportunity Closed as Lost"}
                      </span>
                      {opp?.lostReason && <span style={{ color: "#7F1D1D", fontWeight: 500 }}>— Reason: {opp.lostReason}</span>}
                    </div>

                    {isReviewAdmin && (
                      <div style={{ borderTop: "1px dashed #FECACA", paddingTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div style={{ fontSize: "11.5px", color: "#7F1D1D", lineHeight: 1.4 }}>
                          <strong>Admin Notification:</strong> “Opportunity [{opp.title || opp.opportunityNumber}] has a Lost Request pending/recorded by [{opp.lostRequestedByAdminName || ownerName}]. Please review and approve or revoke this action.”
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
                          {((opp?.lostApprovalStatus || "").toUpperCase() === "PENDING" || (currentStage === "LOST" && (opp?.lostApprovalStatus || "").toUpperCase() !== "APPROVED")) && (
                            <button
                              type="button"
                              disabled={updatingStage}
                              onClick={async () => {
                                if (!isReviewAdmin) {
                                  showToast?.("Access Denied: Only Administrator can approve lost opportunities.", "error");
                                  return;
                                }
                                setUpdatingStage(true);
                                try {
                                  await crmService.approveOpportunityLost(opportunityId, { adminNotes: "Opportunity lost approved by Administrator." });
                                  await crmService.logActivity({
                                    opportunityId,
                                    activityType: "note",
                                    subject: "Lost Status Approved",
                                    notes: "Opportunity lost status approved by Administrator."
                                  }).catch(() => null);
                                  showToast?.("Opportunity marked as Lost confirmed", "success");
                                  await fetchOpportunityDetails();
                                  onOpportunityUpdated?.();
                                } catch (err) {
                                  showToast?.(err.message || "Failed to approve lost status", "error");
                                } finally {
                                  setUpdatingStage(false);
                                }
                              }}
                              style={{
                                padding: "5px 12px",
                                borderRadius: "6px",
                                backgroundColor: "#DC2626",
                                color: "#fff",
                                border: "none",
                                fontSize: "11.5px",
                                fontWeight: 600,
                                cursor: updatingStage ? "not-allowed" : "pointer"
                              }}
                            >
                              {updatingStage ? "Saving..." : "Approve Lost"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={updatingStage}
                            onClick={async () => {
                              if (!isReviewAdmin) {
                                showToast?.("Access Denied: Only Administrator can revoke lost opportunities.", "error");
                                return;
                              }
                              setUpdatingStage(true);
                              try {
                                await crmService.revokeOpportunityLost(opportunityId, { adminNotes: "Lost action revoked by Admin. Opportunity restored to active pipeline." });
                                await crmService.logActivity({
                                  opportunityId,
                                  activityType: "note",
                                  subject: "Lost Action Revoked",
                                  notes: `Lost action revoked by Admin. Opportunity restored to active pipeline (Negotiation).`
                                }).catch(() => null);
                                showToast?.("Lost action revoked. Opportunity restored to active pipeline.", "success");
                                await fetchOpportunityDetails();
                                onOpportunityUpdated?.();
                              } catch (err) {
                                showToast?.(err.message || "Failed to revoke lost action", "error");
                              } finally {
                                setUpdatingStage(false);
                              }
                            }}
                            style={{
                              padding: "5px 12px",
                              borderRadius: "6px",
                              backgroundColor: "#FEF3C7",
                              color: "#92400E",
                              border: "1px solid #FCD34D",
                              fontSize: "11.5px",
                              fontWeight: 600,
                              cursor: updatingStage ? "not-allowed" : "pointer"
                            }}
                          >
                            {updatingStage ? "Saving..." : "Revoke / Restore"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <span style={{ fontSize: "11px", color: "#6B7280", fontWeight: 500 }}>Advance Stage:</span>
                    {currentStage === "QUALIFIED" && (
                      <button
                        disabled={updatingStage}
                        onClick={() => handleStageChange("REQUIREMENT")}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "6px",
                          backgroundColor: "#10B981",
                          color: "#ffffff",
                          border: "none",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        → Requirement
                      </button>
                    )}

                    {currentStage === "REQUIREMENT" && (
                      <button
                        disabled={updatingStage}
                        onClick={() => handleStageChange("PROPOSAL")}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "6px",
                          backgroundColor: "#10B981",
                          color: "#ffffff",
                          border: "none",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        → Proposal
                      </button>
                    )}

                    {currentStage === "PROPOSAL" && (
                      <button
                        disabled={updatingStage}
                        onClick={() => handleStageChange("NEGOTIATION")}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "6px",
                          backgroundColor: "#10B981",
                          color: "#ffffff",
                          border: "none",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        → Negotiation
                      </button>
                    )}

                    {currentStage === "NEGOTIATION" && (
                      <button
                        disabled={updatingStage}
                        onClick={() => handleStageChange("WON")}
                        style={{
                          padding: "6px 14px",
                          borderRadius: "6px",
                          backgroundColor: "#10B981",
                          color: "#ffffff",
                          border: "none",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px"
                        }}
                      >
                        <CheckCircle2 size={13} />
                        <span>Close as WON</span>
                      </button>
                    )}

                    <button
                      disabled={updatingStage}
                      onClick={() => handleStageChange("LOST")}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "6px",
                        backgroundColor: "#FEF2F2",
                        color: "#991B1B",
                        border: "1px solid #FECACA",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        marginLeft: "auto"
                      }}
                    >
                      ✕ Close as Lost
                    </button>
                  </>
                )}
              </div>

              {/* Requirement 6: Display Lost Reason */}
              {opp.lostReason && (
                <div style={{ marginTop: "12px", padding: "10px 14px", backgroundColor: "#FEF2F2", borderRadius: "8px", border: "1px solid #FECACA", fontSize: "12px", color: "#991B1B" }}>
                  <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                    <AlertCircle size={14} />
                    <span>Lost Reason: {opp.lostReason}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Deal Metrics Card */}
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #E5E7EB",
                borderRadius: "12px",
                padding: "18px"
              }}
            >
              <h4 style={{ margin: "0 0 14px 0", fontSize: "14px", fontWeight: 700, color: "#111827" }}>
                Deal Metrics
              </h4>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "14px", fontSize: "13px" }}>
                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Deal Value</span>
                  <strong style={{ color: "#10B981", fontSize: "16px" }}>
                    {formatINR(dealValue)}
                  </strong>
                </div>

                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Probability</span>
                  <strong style={{ color: "#111827", fontSize: "16px" }}>{probability}%</strong>
                </div>

                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Expected Close</span>
                  <span style={{ color: "#111827", fontWeight: 600 }}>{formatCloseDate(opp.expectedCloseDate)}</span>
                </div>

                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Owner</span>
                  <span style={{ color: "#111827", fontWeight: 500 }}>{ownerName}</span>
                </div>

                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Opportunity ID</span>
                  <span style={{ color: "#111827", fontWeight: 600 }}>{oppIdDisplay}</span>
                </div>

                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Originating Lead</span>
                  <span style={{ color: "#111827" }}>{opp.leadNumber || "—"}</span>
                </div>

                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "2px" }}>Created On</span>
                  <span style={{ color: "#111827" }}>{formatCloseDate(opp.createdAt)}</span>
                </div>
              </div>

              {opp.notes && (
                <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px solid #F3F4F6" }}>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block", marginBottom: "4px" }}>
                    Requirement Notes
                  </span>
                  <div style={{ fontSize: "12px", color: "#374151", backgroundColor: "#F9FAFB", padding: "10px", borderRadius: "8px" }}>
                    {opp.notes}
                  </div>
                </div>
              )}
            </div>

            {/* Requirement 1: Associated Company & Contact Card */}
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #E5E7EB",
                borderRadius: "12px",
                padding: "18px"
              }}
            >
              <h4 style={{ margin: "0 0 12px 0", fontSize: "14px", fontWeight: 700, color: "#111827" }}>
                Account & Contact
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block" }}>Company Name</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "5px", fontWeight: 600, color: "#0F172A" }}>
                    <Building size={14} color="#2563EB" />
                    <span>{opp.companyName || "—"}</span>
                  </div>
                </div>
                <div>
                  <span style={{ color: "#6B7280", fontSize: "11px", display: "block" }}>Contact Person</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "5px", fontWeight: 600, color: "#0F172A" }}>
                    <User size={14} color="#6B7280" />
                    <span>{opp.contactName || "—"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Requirement 4: Call Log History */}
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #E5E7EB",
                borderRadius: "12px",
                padding: "18px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Phone size={15} color="#2563EB" />
                  <h4 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#111827" }}>
                    Call Log History ({callHistoryList.length})
                  </h4>
                </div>
              </div>

              {callHistoryList.length === 0 ? (
                <div style={{ padding: "14px", textAlign: "center", backgroundColor: "#F9FAFB", borderRadius: "8px", border: "1px dashed #CBD5E1", color: "#6B7280", fontSize: "12px" }}>
                  No call logs recorded for this opportunity yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {callHistoryList.map((call, idx) => (
                    <div
                      key={call.id || idx}
                      style={{
                        padding: "10px 12px",
                        backgroundColor: "#F8FAFC",
                        borderRadius: "8px",
                        border: "1px solid #E2E8F0",
                        fontSize: "12px"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span style={{ fontWeight: 700, color: "#1D4ED8", backgroundColor: "#EFF6FF", padding: "1px 6px", borderRadius: "4px", fontSize: "10.5px" }}>
                            {call.activityType ? call.activityType.toUpperCase() : "CALL"}
                          </span>
                          {call.callOutcome && (
                            <span style={{ fontWeight: 600, color: "#92400E", backgroundColor: "#FEF3C7", padding: "1px 6px", borderRadius: "4px", fontSize: "10.5px" }}>
                              {call.callOutcome.replace(/_/g, " ")}
                            </span>
                          )}
                          {call.durationMinutes != null && (
                            <span style={{ color: "#64748B", fontSize: "11px" }}>
                              {call.durationMinutes} min{call.durationMinutes > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: "11px", color: "#94A3B8" }}>
                          {formatDate(call.activityDate || call.createdAt)}
                        </span>
                      </div>

                      {call.subject && <div style={{ fontWeight: 600, color: "#1E293B", marginBottom: "2px" }}>{call.subject}</div>}
                      {call.notes && <div style={{ color: "#475569", lineHeight: 1.4, marginBottom: "4px" }}>{call.notes}</div>}

                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748B", borderTop: "1px solid #F1F5F9", paddingTop: "4px" }}>
                        <span>Logged by: <strong style={{ color: "#334155" }}>{call.performedByAdminName || call.createdByName || ownerName}</strong></span>
                        {call.followUpDate && <span>Follow-up: <strong style={{ color: "#D97706" }}>{formatFollowUpDate(call.followUpDate)}</strong></span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Linked Quotations Section */}
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #E5E7EB",
                borderRadius: "12px",
                padding: "18px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h4 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#111827" }}>
                  Quotations ({quotations.length})
                </h4>
                <button
                  type="button"
                  onClick={() => onOpenQuotationBuilder?.(opp)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "6px",
                    backgroundColor: "#10B981",
                    color: "#ffffff",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <Plus size={14} />
                  <span>New Quotation</span>
                </button>
              </div>

              {quotations.length === 0 ? (
                <div style={{ padding: "20px", textAlign: "center", color: "#6B7280", fontSize: "12px", backgroundColor: "#F9FAFB", borderRadius: "8px" }}>
                  No quotations created for this opportunity yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {quotations.map((q) => (
                    <div
                      key={q.id}
                      style={{
                        padding: "10px 14px",
                        backgroundColor: "#F9FAFB",
                        borderRadius: "8px",
                        border: "1px solid #E5E7EB",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "13px", color: "#111827" }}>
                          {q.quotationNumber || `QT-${q.id}`}
                        </div>
                        <div style={{ fontSize: "11px", color: "#6B7280" }}>
                          Valid until: {formatCloseDate(q.validUntil)}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span style={{ fontWeight: 700, fontSize: "13px", color: "#10B981" }}>
                          {formatINR(q.totalAmount)}
                        </span>
                        <QuotationStatusBadge status={q.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity Timeline */}
            <ActivityTimeline
              activities={activities}
              opportunityId={opportunityId}
              companyId={opp.companyId}
              contactId={opp.contactId}
              onRefresh={fetchOpportunityDetails}
              showToast={showToast}
            />
          </div>
        )}

        {/* Requirement 6: Lost Reason Dialog Modal */}
        {showLostModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0, 0, 0, 0.5)",
              zIndex: 1300,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px"
            }}
            onClick={() => setShowLostModal(false)}
          >
            <div
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "14px",
                padding: "22px",
                width: "100%",
                maxWidth: "460px",
                boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)"
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h4 style={{ margin: "0 0 6px 0", fontSize: "16px", fontWeight: 700, color: "#111827" }}>
                Select Lost Reason
              </h4>
              <p style={{ margin: "0 0 14px 0", fontSize: "12px", color: "#6B7280" }}>
                Please specify why this deal is being marked as Lost:
              </p>

              {/* Standard Options */}
              <div style={{ marginBottom: "14px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "6px" }}>
                  Reason Category *
                </label>
                <select
                  value={selectedLostReason}
                  onChange={(e) => setSelectedLostReason(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "1px solid #D1D5DB",
                    fontSize: "13px",
                    backgroundColor: "#ffffff",
                    boxSizing: "border-box"
                  }}
                >
                  {LOST_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              {/* Custom input if Other is selected */}
              {selectedLostReason === "Other" && (
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                    Enter Lost Reason *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter specific lost reason..."
                    value={customLostReason}
                    onChange={(e) => setCustomLostReason(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
                      fontSize: "13px",
                      boxSizing: "border-box"
                    }}
                  />
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "18px" }}>
                <button
                  type="button"
                  onClick={() => setShowLostModal(false)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "6px",
                    border: "1px solid #D1D5DB",
                    backgroundColor: "#ffffff",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer"
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={updatingStage || (selectedLostReason === "Other" && !customLostReason.trim())}
                  onClick={handleConfirmLost}
                  style={{
                    padding: "8px 18px",
                    borderRadius: "6px",
                    backgroundColor: "#EF4444",
                    color: "#ffffff",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: (selectedLostReason === "Other" && !customLostReason.trim()) || updatingStage ? "not-allowed" : "pointer"
                  }}
                >
                  {updatingStage ? "Submitting..." : "Submit Lost Request"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Requirement 8: Confirmed / Won -> Order Tracking Modal */}
        {showOrderTrackingModal && opp && (
          <CreateOrderTrackingModal
            isOpen={showOrderTrackingModal}
            onClose={() => setShowOrderTrackingModal(false)}
            initialData={{
              companyName: opp.companyName,
              contactName: opp.contactName,
              mobile: opp.contactPhone,
              email: opp.contactEmail,
              product: opp.title,
              requirement: opp.notes,
              expectedValue: opp.value,
              deliveryDate: opp.expectedCloseDate,
              id: opp.id
            }}
            onOrderTrackingSaved={() => {
              fetchOpportunityDetails();
              onOpportunityUpdated?.();
            }}
            showToast={showToast}
          />
        )}

        {/* Edit Opportunity Modal */}
        {isEditingOpp && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(15, 23, 42, 0.55)",
              zIndex: 1350,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px"
            }}
            onClick={() => !savingOppEdit && setIsEditingOpp(false)}
          >
            <form
              onSubmit={handleSaveOppEdit}
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "14px",
                width: "100%",
                maxWidth: "460px",
                padding: "22px",
                boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)",
                display: "flex",
                flexDirection: "column",
                gap: "12px"
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                  Edit Opportunity
                </h4>
                <button
                  type="button"
                  onClick={() => !savingOppEdit && setIsEditingOpp(false)}
                  style={{ background: "none", border: "none", color: "#64748B", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={oppEditForm.title}
                  onChange={(e) => setOppEditForm({ ...oppEditForm, title: e.target.value })}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13px", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                    Deal Value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={oppEditForm.value}
                    onChange={(e) => setOppEditForm({ ...oppEditForm, value: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                    Probability (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={oppEditForm.probability}
                    onChange={(e) => setOppEditForm({ ...oppEditForm, probability: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                  Expected Close Date
                </label>
                <input
                  type="date"
                  value={oppEditForm.expectedCloseDate}
                  onChange={(e) => setOppEditForm({ ...oppEditForm, expectedCloseDate: e.target.value })}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={oppEditForm.notes}
                  onChange={(e) => setOppEditForm({ ...oppEditForm, notes: e.target.value })}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #CBD5E1", fontSize: "13px", resize: "vertical", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  disabled={savingOppEdit}
                  onClick={() => setIsEditingOpp(false)}
                  style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #CBD5E1", backgroundColor: "#fff", fontSize: "12.5px", fontWeight: 600, color: "#475569", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOppEdit}
                  style={{ padding: "8px 16px", borderRadius: "8px", border: "none", backgroundColor: "#2563EB", fontSize: "12.5px", fontWeight: 600, color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <Save size={14} />
                  <span>{savingOppEdit ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Delete Opportunity Confirmation Modal */}
        {showDeleteConfirm && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(15, 23, 42, 0.55)",
              zIndex: 1350,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px"
            }}
            onClick={() => !deletingOpp && setShowDeleteConfirm(false)}
          >
            <div
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "14px",
                width: "100%",
                maxWidth: "420px",
                padding: "22px",
                boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)"
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h4 style={{ margin: "0 0 8px 0", fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                Delete Opportunity?
              </h4>
              <p style={{ margin: "0 0 18px 0", fontSize: "13px", color: "#475569", lineHeight: 1.5 }}>
                Are you sure you want to delete <strong>{opp?.title || "this opportunity"}</strong>? This action cannot be undone.
              </p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  disabled={deletingOpp}
                  onClick={() => setShowDeleteConfirm(false)}
                  style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #CBD5E1", backgroundColor: "#fff", fontSize: "12.5px", fontWeight: 600, color: "#475569", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingOpp}
                  onClick={handleDeleteOpp}
                  style={{ padding: "8px 16px", borderRadius: "8px", border: "none", backgroundColor: "#DC2626", fontSize: "12.5px", fontWeight: 600, color: "#fff", cursor: "pointer" }}
                >
                  {deletingOpp ? "Deleting..." : "Delete Opportunity"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
