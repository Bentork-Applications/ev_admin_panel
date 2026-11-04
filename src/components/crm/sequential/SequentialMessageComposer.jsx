import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  Send,
  Save,
  Eye,
  Paperclip,
  Trash2,
  Image as ImageIcon,
  FileText,
  Film,
  FileSpreadsheet,
  File,
  AlertCircle,
  MessageSquare,
  Mail,
  Smartphone,
  Layers,
  Sparkles,
  CheckCircle2,
  UploadCloud,
  Loader2,
  CheckCheck,
  Calendar,
  X,
  Clock,
  Lock,
  Hourglass,
  ArrowRight
} from "lucide-react";
import {
  validateAttachmentFile,
  generateImageThumbnail,
  formatFileSize,
  registerSessionAttachment
} from "../../../utils/crmAttachmentUtils";
import {
  getLocalDateString,
  isScheduleDueOrPassed,
  formatScheduleDisplay,
  formatFollowUpDate,
  formatFollowUpTime
} from "../../../utils/sequentialScheduleUtils";
import { SendConfirmationModal } from "./SendConfirmationModal";
import { MessagePreviewModal } from "./MessagePreviewModal";

export const SequentialMessageComposer = ({
  roundNumber = 1,
  currentExecutionRound = 1,
  composerState = {},
  selectedCount = 0,
  eligibleLeads = [],
  onUpdateComposer,
  onSaveDraft,
  onSendMessage,
  onSaveAdvanceSchedule,
  roundSchedule = {},
  isLocked = false,
  isCompleted = false,
  savingDraft = false,
  sending = false,
  showToast
}) => {
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [fileError, setFileError] = useState("");
  const [previewLeadIndex, setPreviewLeadIndex] = useState(0);

  // Advance Scheduling form state
  const tomorrowStr = useMemo(() => {
    const d = new Date(Date.now() + 86400000);
    return getLocalDateString(d);
  }, []);

  const [scheduleDate, setScheduleDate] = useState(roundSchedule?.plannedDate || tomorrowStr);
  const [scheduleTime, setScheduleTime] = useState(
    roundSchedule?.plannedTime ? roundSchedule.plannedTime.slice(0, 5) : "10:00"
  );
  const [scheduleMode, setScheduleMode] = useState(roundSchedule?.sendMode || "MANUAL");
  const [savingSchedule, setSavingSchedule] = useState(false);

  useEffect(() => {
    if (roundSchedule?.plannedDate) {
      setScheduleDate(roundSchedule.plannedDate);
    }
    if (roundSchedule?.plannedTime) {
      setScheduleTime(roundSchedule.plannedTime.slice(0, 5));
    }
    if (roundSchedule?.sendMode) {
      setScheduleMode(roundSchedule.sendMode);
    }
  }, [roundSchedule]);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  const subject = composerState?.subject || "";
  const body = composerState?.body || "";
  const channel = composerState?.channel || "WHATSAPP";
  const attachments = composerState?.attachments || [];
  const sendMode = composerState?.sendMode || scheduleMode || "MANUAL";

  // Immediate next round derivation
  const isImmediateNextRound = roundNumber === currentExecutionRound + 1;
  const previousRoundCompleted = roundNumber === 1 || roundNumber <= currentExecutionRound;
  const effectivePlannedDate = roundSchedule?.plannedDate || null;
  const effectivePlannedTime = roundSchedule?.plannedTime || null;
  const isScheduleDue = !effectivePlannedDate || isScheduleDueOrPassed(effectivePlannedDate, effectivePlannedTime);

  // Selected sample lead for live preview
  const sampleLead = useMemo(() => {
    if (eligibleLeads && eligibleLeads.length > 0) {
      return eligibleLeads[previewLeadIndex] || eligibleLeads[0];
    }
    return {
      contactName: "Rajesh Verma",
      companyName: "Apex EV Logistics",
      city: "Pune",
      state: "Maharashtra",
      contactPhone: "9876543210"
    };
  }, [eligibleLeads, previewLeadIndex]);

  // Dynamic variable replacement helper for live preview
  const renderLiveText = (text) => {
    if (!text) return "";
    const name = sampleLead.contactName || sampleLead.name || "Rajesh Verma";
    const comp = sampleLead.companyName || sampleLead.company || "Apex EV Logistics";
    const city = sampleLead.city || "Pune";
    const state = sampleLead.state || "Maharashtra";
    const phone = sampleLead.contactPhone || sampleLead.phone || "9876543210";

    return text
      .replace(/\{\{contactName\}\}/gi, name)
      .replace(/\{\{companyName\}\}/gi, comp)
      .replace(/\{\{city\}\}/gi, city)
      .replace(/\{\{state\}\}/gi, state)
      .replace(/\{\{contactPhone\}\}/gi, phone)
      .replace(/\{\{phone\}\}/gi, phone);
  };

  // Field change handler
  const handleFieldChange = (field, val) => {
    if (isCompleted || isLocked) return;
    onUpdateComposer({
      ...composerState,
      [field]: val
    });
  };

  // Insert token tag at cursor position
  const handleInsertTag = (tag) => {
    if (isCompleted || isLocked) return;
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart ?? body.length;
      const end = textarea.selectionEnd ?? body.length;
      const nextBody = body.substring(0, start) + tag + body.substring(end);
      handleFieldChange("body", nextBody);

      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + tag.length, start + tag.length);
      }, 50);
    } else {
      handleFieldChange("body", body ? `${body} ${tag}` : tag);
    }
  };

  // File selection
  const handleFileSelect = async (fileList) => {
    if (!fileList || fileList.length === 0 || isCompleted || isLocked) return;
    setFileError("");
    setProcessingFiles(true);

    const newAttachments = [];
    let rejectedCount = 0;
    let lastError = "";

    for (const file of Array.from(fileList)) {
      const validation = validateAttachmentFile(file);
      if (!validation.valid) {
        rejectedCount++;
        lastError = validation.error;
        continue;
      }

      const id = `att-r${roundNumber}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const previewUrl = registerSessionAttachment(id, file);

      let thumbnail = null;
      if (validation.category === "image") {
        thumbnail = await generateImageThumbnail(file, 300, 300);
      }

      newAttachments.push({
        id,
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        category: validation.category,
        previewUrl,
        thumbnail,
        uploadedAt: new Date().toISOString()
      });
    }

    if (rejectedCount > 0) {
      setFileError(lastError || `${rejectedCount} file(s) failed size or format check.`);
      showToast?.(lastError, "warning");
    }

    if (newAttachments.length > 0) {
      handleFieldChange("attachments", [...attachments, ...newAttachments]);
      showToast?.(`Added ${newAttachments.length} attachment(s)`, "success");
    }

    setProcessingFiles(false);
  };

  const handleRemoveAttachment = (id) => {
    if (isCompleted || isLocked) return;
    const filtered = attachments.filter((a) => a.id !== id);
    handleFieldChange("attachments", filtered);
  };

  const renderFileIcon = (cat) => {
    switch (cat) {
      case "image":
        return <ImageIcon size={15} color="#2563EB" />;
      case "pdf":
        return <FileText size={15} color="#DC2626" />;
      case "video":
        return <Film size={15} color="#7C3AED" />;
      case "document":
        return <FileSpreadsheet size={15} color="#059669" />;
      default:
        return <File size={15} color="#64748B" />;
    }
  };

  const handleTriggerSend = () => {
    if (isCompleted) {
      showToast?.("This round is already completed", "info");
      return;
    }
    if (!previousRoundCompleted) {
      showToast?.(`Cannot dispatch Round ${roundNumber}: Waiting for Round ${roundNumber - 1} to complete first`, "error");
      return;
    }
    if (selectedCount === 0) {
      showToast?.("Please select at least one lead before sending", "error");
      return;
    }
    if (!subject.trim()) {
      showToast?.("Please enter a message subject", "error");
      return;
    }
    if (!body.trim()) {
      showToast?.("Please enter message body", "error");
      return;
    }
    setShowConfirmModal(true);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* 2-Column Responsive Layout: Left = Composer, Right = Live WhatsApp Preview */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.4fr) minmax(320px, 1fr)",
          gap: "20px",
          alignItems: "start"
        }}
      >
        {/* LEFT COLUMN: Message Editor */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "14px",
            border: "1px solid #E2E8F0",
            padding: "20px 22px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
            display: "flex",
            flexDirection: "column",
            gap: "16px"
          }}
        >
          {/* Section Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                Configure Round {roundNumber} Message
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748B" }}>
                Targeting <strong>{selectedCount}</strong> selected contacts
              </p>
            </div>

            {/* Quick Actions */}
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  backgroundColor: "#FFFFFF",
                  color: "#475569",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px"
                }}
              >
                <Eye size={14} />
                <span>Modal View</span>
              </button>

              <button
                type="button"
                onClick={onSaveDraft}
                disabled={savingDraft || isCompleted || isLocked}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  backgroundColor: "#FFFFFF",
                  color: "#334155",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: savingDraft || isCompleted || isLocked ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px"
                }}
              >
                {savingDraft ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                <span>Save Draft</span>
              </button>
            </div>
          </div>

          {/* Advance Scheduling & Execution State Alert Banner */}
          {isCompleted ? (
            <div
              style={{
                backgroundColor: "#DCFCE7",
                border: "1px solid #BBF7D0",
                borderRadius: "10px",
                padding: "10px 14px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "12.5px",
                color: "#166534"
              }}
            >
              <CheckCircle2 size={16} color="#16A34A" />
              <span>
                <strong>Round {roundNumber} Completed:</strong> All messages dispatched successfully. History and delivery receipts are recorded.
              </span>
            </div>
          ) : isLocked ? (
            <div
              style={{
                backgroundColor: "#F1F5F9",
                border: "1px solid #E2E8F0",
                borderRadius: "10px",
                padding: "10px 14px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "12.5px",
                color: "#64748B"
              }}
            >
              <Lock size={16} color="#94A3B8" />
              <span>
                <strong>Round {roundNumber} is Locked:</strong> Complete Round {currentExecutionRound} to advance.
              </span>
            </div>
          ) : !previousRoundCompleted ? (
            <div
              style={{
                backgroundColor: isScheduleDue && effectivePlannedDate ? "#FEF2F2" : "#FFFBEB",
                border: `1.5px solid ${isScheduleDue && effectivePlannedDate ? "#FECACA" : "#FDE68A"}`,
                borderRadius: "10px",
                padding: "10px 14px",
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                fontSize: "12.5px",
                color: isScheduleDue && effectivePlannedDate ? "#991B1B" : "#92400E"
              }}
            >
              <Hourglass size={16} color={isScheduleDue && effectivePlannedDate ? "#DC2626" : "#D97706"} style={{ flexShrink: 0, marginTop: "2px" }} />
              <div>
                <strong>
                  {effectivePlannedDate
                    ? isScheduleDue
                      ? `⚠️ Scheduled time has arrived, but message dispatch remains BLOCKED:`
                      : `⏳ Advance Scheduled (Waiting for Round ${roundNumber - 1}):`
                    : `💡 Advance Scheduling Mode (Round ${roundNumber}):`}
                </strong>
                <div style={{ marginTop: "2px", lineHeight: "1.4" }}>
                  {effectivePlannedDate ? (
                    <>
                      Round {roundNumber} is scheduled for <strong>{formatScheduleDisplay(effectivePlannedDate, effectivePlannedTime)}</strong> ({scheduleMode} mode).
                      {" "}Sending is strictly <strong>BLOCKED</strong> until Round {roundNumber - 1} is completed.
                    </>
                  ) : (
                    <>
                      Round {roundNumber - 1} is currently in progress. You can configure Round {roundNumber}'s schedule and message template in advance.
                      It will wait safely in <strong>WAITING</strong> status until Round {roundNumber - 1} finishes.
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : effectivePlannedDate ? (
            <div
              style={{
                backgroundColor: isScheduleDue ? "#ECFDF5" : "#EFF6FF",
                border: `1px solid ${isScheduleDue ? "#A7F3D0" : "#BFDBFE"}`,
                borderRadius: "10px",
                padding: "10px 14px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "12.5px",
                color: isScheduleDue ? "#065F46" : "#1E40AF"
              }}
            >
              {isScheduleDue ? <CheckCircle2 size={16} color="#059669" /> : <Clock size={16} color="#2563EB" />}
              <div>
                {isScheduleDue ? (
                  <span>
                    <strong>Scheduled Time Arrived!</strong> Round {roundNumber} was scheduled for {formatScheduleDisplay(effectivePlannedDate, effectivePlannedTime)} and is now ready to dispatch.
                  </span>
                ) : (
                  <span>
                    <strong>Scheduled:</strong> Round {roundNumber} will dispatch on <strong>{formatScheduleDisplay(effectivePlannedDate, effectivePlannedTime)}</strong> ({scheduleMode} mode).
                  </span>
                )}
              </div>
            </div>
          ) : null}

          {/* Delivery Channel Pill Selector */}
          <div>
            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "6px" }}>
              Delivery Channel
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
              <button
                type="button"
                disabled={isCompleted || isLocked}
                onClick={() => handleFieldChange("channel", "WHATSAPP")}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: channel === "WHATSAPP" ? "2px solid #25D366" : "1px solid #CBD5E1",
                  backgroundColor: channel === "WHATSAPP" ? "#F0FDF4" : "#FFFFFF",
                  color: channel === "WHATSAPP" ? "#15803D" : "#475569",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: isCompleted || isLocked ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px"
                }}
              >
                <MessageSquare size={14} color={channel === "WHATSAPP" ? "#16A34A" : "#64748B"} />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                disabled={isCompleted || isLocked}
                onClick={() => handleFieldChange("channel", "EMAIL")}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: channel === "EMAIL" ? "2px solid #2563EB" : "1px solid #CBD5E1",
                  backgroundColor: channel === "EMAIL" ? "#EFF6FF" : "#FFFFFF",
                  color: channel === "EMAIL" ? "#1D4ED8" : "#475569",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: isCompleted || isLocked ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px"
                }}
              >
                <Mail size={14} color={channel === "EMAIL" ? "#2563EB" : "#64748B"} />
                <span>Email</span>
              </button>

              <button
                type="button"
                disabled={isCompleted || isLocked}
                onClick={() => handleFieldChange("channel", "BOTH")}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: channel === "BOTH" ? "2px solid #7C3AED" : "1px solid #CBD5E1",
                  backgroundColor: channel === "BOTH" ? "#FAF5FF" : "#FFFFFF",
                  color: channel === "BOTH" ? "#6D28D9" : "#475569",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: isCompleted || isLocked ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px"
                }}
              >
                <Sparkles size={14} color={channel === "BOTH" ? "#7C3AED" : "#64748B"} />
                <span>Both</span>
              </button>
            </div>
          </div>

          {/* Subject Field */}
          <div>
            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "4px" }}>
              Message Subject / Outreach Title *
            </label>
            <input
              type="text"
              value={subject}
              disabled={isCompleted || isLocked}
              onChange={(e) => handleFieldChange("subject", e.target.value)}
              placeholder="e.g. Welcome to Bentork EV Solutions: Inquiry Follow-up"
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                fontSize: "13px",
                boxSizing: "border-box",
                outline: "none"
              }}
            />
          </div>

          {/* Dynamic Variable Chips */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                Personalization Tags (Click to insert)
              </label>
              <span style={{ fontSize: "11px", color: "#64748B" }}>Appends to message cursor</span>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {[
                { label: "Contact Name", tag: "{{contactName}}" },
                { label: "Company Name", tag: "{{companyName}}" },
                { label: "City", tag: "{{city}}" },
                { label: "State", tag: "{{state}}" },
                { label: "Phone", tag: "{{contactPhone}}" }
              ].map((v) => (
                <button
                  key={v.tag}
                  type="button"
                  disabled={isCompleted || isLocked}
                  onClick={() => handleInsertTag(v.tag)}
                  style={{
                    padding: "4px 9px",
                    borderRadius: "6px",
                    border: "1px solid #BFDBFE",
                    backgroundColor: "#EFF6FF",
                    color: "#1E40AF",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: isCompleted || isLocked ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    transition: "all 0.1s ease"
                  }}
                >
                  <span>{v.label}</span>
                  <span style={{ color: "#60A5FA", fontSize: "10px" }}>{v.tag}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Message Body Field */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                Message Body *
              </label>
              <span style={{ fontSize: "11px", color: "#64748B" }}>
                {body.length} characters · {body.trim() ? body.trim().split(/\s+/).length : 0} words
              </span>
            </div>

            <textarea
              ref={textareaRef}
              rows={8}
              value={body}
              disabled={isCompleted || isLocked}
              onChange={(e) => handleFieldChange("body", e.target.value)}
              placeholder="Hi {{contactName}},\n\nThank you for connecting with Bentork. We design and manufacture high-efficiency Lithium-ion battery packs tailored for commercial and industrial EV fleets in {{city}}.\n\nCould we schedule a brief 10-minute call to understand your battery requirements?\n\nBest regards,\nBentork Sales Team"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                fontSize: "13px",
                lineHeight: "1.5",
                fontFamily: "inherit",
                boxSizing: "border-box",
                outline: "none",
                resize: "vertical"
              }}
            />
          </div>

          {/* Attachments Section */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
                Attachments & Documents ({attachments.length})
              </label>
              <span style={{ fontSize: "11px", color: "#64748B" }}>Max 15MB · PDF, Images, Word, Excel, MP4</span>
            </div>

            {/* Drop Zone */}
            {!isCompleted && !isLocked && (
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: "1.5px dashed #CBD5E1",
                  borderRadius: "10px",
                  padding: "12px 16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  backgroundColor: "#F8FAFC",
                  cursor: "pointer",
                  transition: "all 0.15s ease"
                }}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  multiple
                  accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.csv,video/mp4"
                  onChange={(e) => handleFileSelect(e.target.files)}
                />
                <Paperclip size={16} color="#2563EB" />
                <span style={{ fontSize: "12px", color: "#475569", fontWeight: 500 }}>
                  {processingFiles ? "Processing file..." : "Click or drag & drop files to attach"}
                </span>
              </div>
            )}

            {fileError && (
              <div style={{ fontSize: "11.5px", color: "#DC2626", marginTop: "4px" }}>
                {fileError}
              </div>
            )}

            {/* Uploaded Files List */}
            {attachments.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "6px 10px",
                      borderRadius: "6px",
                      backgroundColor: "#F1F5F9",
                      border: "1px solid #E2E8F0"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", overflow: "hidden" }}>
                      {att.thumbnail ? (
                        <img
                          src={att.thumbnail}
                          alt={att.name}
                          style={{ width: "24px", height: "24px", borderRadius: "4px", objectFit: "cover" }}
                        />
                      ) : (
                        renderFileIcon(att.category)
                      )}
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 500,
                          color: "#1E293B",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          maxWidth: "260px"
                        }}
                      >
                        {att.name}
                      </span>
                      <span style={{ fontSize: "11px", color: "#64748B" }}>
                        ({formatFileSize(att.size)})
                      </span>
                    </div>

                    {!isCompleted && !isLocked && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(att.id)}
                        style={{
                          background: "none",
                          border: "none",
                          color: "#94A3B8",
                          cursor: "pointer",
                          padding: "2px"
                        }}
                        title="Remove attachment"
                      >
                        <Trash2 size={13} color="#EF4444" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Advance Scheduling Configuration Card */}
          {!isCompleted && !isLocked && (
            <div
              style={{
                backgroundColor: isImmediateNextRound ? "#F0F9FF" : "#F8FAFC",
                border: isImmediateNextRound ? "1.5px solid #BAE6FD" : "1px solid #E2E8F0",
                borderRadius: "12px",
                padding: "14px 16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Calendar size={15} color="#0284C7" />
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>
                    {isImmediateNextRound
                      ? `Advance Scheduling – Round ${roundNumber}`
                      : `Schedule Outreach – Round ${roundNumber}`}
                  </span>
                </div>

                {effectivePlannedDate ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "10px",
                        backgroundColor: !previousRoundCompleted
                          ? "#FEF3C7"
                          : isScheduleDue
                          ? "#DCFCE7"
                          : "#E0F2FE",
                        color: !previousRoundCompleted
                          ? "#92400E"
                          : isScheduleDue
                          ? "#166534"
                          : "#0369A1"
                      }}
                    >
                      {!previousRoundCompleted
                        ? `WAITING (R${roundNumber - 1})`
                        : isScheduleDue
                        ? "SCHEDULE DUE"
                        : "SCHEDULED"}
                    </span>
                    <span style={{ fontSize: "11px", color: "#475569", fontWeight: 600 }}>
                      {formatFollowUpDate(effectivePlannedDate)} at {formatFollowUpTime(effectivePlannedTime)}
                    </span>
                  </div>
                ) : (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#64748B",
                      backgroundColor: "#F1F5F9",
                      border: "1px solid #E2E8F0",
                      padding: "2px 8px",
                      borderRadius: "10px"
                    }}
                  >
                    Not Scheduled
                  </span>
                )}
              </div>

              <p style={{ margin: 0, fontSize: "12px", color: "#64748B", lineHeight: "1.4" }}>
                {isImmediateNextRound
                  ? `Configure date, time, and mode ahead of time. Round ${roundNumber} will wait until Round ${roundNumber - 1} completes.`
                  : `Plan your dispatch date, time, and execution mode.`}
              </p>

              {/* Date & Time Picker */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ fontSize: "11.5px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>
                    Planned Date
                  </label>
                  <input
                    type="date"
                    min={getLocalDateString()}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      borderRadius: "6px",
                      border: "1px solid #CBD5E1",
                      fontSize: "12px",
                      backgroundColor: "#FFFFFF",
                      color: "#1E293B"
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: "11.5px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>
                    Planned Time
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      borderRadius: "6px",
                      border: "1px solid #CBD5E1",
                      fontSize: "12px",
                      backgroundColor: "#FFFFFF",
                      color: "#1E293B"
                    }}
                  />
                </div>
              </div>

              {/* Execution Mode Selector */}
              <div>
                <label style={{ fontSize: "11.5px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>
                  Execution Mode
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setScheduleMode("MANUAL")}
                    style={{
                      padding: "6px 10px",
                      borderRadius: "6px",
                      border: scheduleMode === "MANUAL" ? "2px solid #0284C7" : "1px solid #CBD5E1",
                      backgroundColor: scheduleMode === "MANUAL" ? "#E0F2FE" : "#FFFFFF",
                      color: scheduleMode === "MANUAL" ? "#0369A1" : "#64748B",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    MANUAL (Admin Confirms)
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode("AUTOMATIC")}
                    style={{
                      padding: "6px 10px",
                      borderRadius: "6px",
                      border: scheduleMode === "AUTOMATIC" ? "2px solid #0284C7" : "1px solid #CBD5E1",
                      backgroundColor: scheduleMode === "AUTOMATIC" ? "#E0F2FE" : "#FFFFFF",
                      color: scheduleMode === "AUTOMATIC" ? "#0369A1" : "#64748B",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    AUTOMATIC (System Triggers)
                  </button>
                </div>
              </div>

              {/* Save Advance Schedule Button */}
              <button
                type="button"
                disabled={savingSchedule}
                onClick={async () => {
                  setSavingSchedule(true);
                  try {
                    await onSaveAdvanceSchedule?.({
                      plannedDate: scheduleDate,
                      plannedTime: scheduleTime,
                      sendMode: scheduleMode
                    });
                  } finally {
                    setSavingSchedule(false);
                  }
                }}
                style={{
                  padding: "8px 14px",
                  borderRadius: "6px",
                  backgroundColor: "#0284C7",
                  color: "#FFFFFF",
                  border: "none",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: savingSchedule ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  boxShadow: "0 2px 4px rgba(2, 132, 199, 0.2)"
                }}
              >
                {savingSchedule ? <Loader2 size={13} className="animate-spin" /> : <Clock size={13} />}
                <span>
                  {effectivePlannedDate
                    ? "Update Advance Schedule & Sync to Hub"
                    : "Save Advance Schedule & Sync to Hub"}
                </span>
              </button>
            </div>
          )}

          {/* Trigger Send / Schedule Controls */}
          <div style={{ paddingTop: "6px" }}>
            {isCompleted ? (
              <button
                type="button"
                disabled
                style={{
                  width: "100%",
                  padding: "10px 18px",
                  borderRadius: "8px",
                  backgroundColor: "#F1F5F9",
                  color: "#64748B",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px"
                }}
              >
                <CheckCircle2 size={16} color="#16A34A" />
                <span>Round {roundNumber} Already Completed</span>
              </button>
            ) : isLocked ? (
              <button
                type="button"
                disabled
                style={{
                  width: "100%",
                  padding: "10px 18px",
                  borderRadius: "8px",
                  backgroundColor: "#F1F5F9",
                  color: "#94A3B8",
                  border: "1px dashed #CBD5E1",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px"
                }}
              >
                <Lock size={16} />
                <span>Round {roundNumber} is Locked</span>
              </button>
            ) : !previousRoundCompleted ? (
              // BLOCKED SENDING RULE: Previous round is NOT completed
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <button
                  type="button"
                  disabled
                  title={`Message sending is locked until Round ${roundNumber - 1} completes.`}
                  style={{
                    width: "100%",
                    padding: "11px 18px",
                    borderRadius: "8px",
                    backgroundColor: "#F8FAFC",
                    color: "#94A3B8",
                    border: "1.5px dashed #CBD5E1",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: "not-allowed",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px"
                  }}
                >
                  <Lock size={15} color="#94A3B8" />
                  <span>Waiting for Previous Round (Round {roundNumber - 1})</span>
                </button>
                <p style={{ margin: 0, fontSize: "11.5px", color: "#64748B", textAlign: "center" }}>
                  Schedule is safely stored in Hub. Message dispatch will unlock once Round {roundNumber - 1} finishes and scheduled time arrives.
                </p>
              </div>
            ) : effectivePlannedDate && !isScheduleDue ? (
              // Previous round completed, but scheduled time is still in future
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div
                  style={{
                    backgroundColor: "#EFF6FF",
                    border: "1px solid #BFDBFE",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                    color: "#1E40AF",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  <Clock size={14} color="#2563EB" />
                  <span>
                    Scheduled for <strong>{formatScheduleDisplay(effectivePlannedDate, effectivePlannedTime)}</strong>. Waiting for scheduled time.
                  </span>
                </div>

                <button
                  type="button"
                  disabled={sending}
                  onClick={handleTriggerSend}
                  style={{
                    width: "100%",
                    padding: "10px 18px",
                    borderRadius: "8px",
                    backgroundColor: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: sending ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 3px 8px rgba(37,99,235,0.25)"
                  }}
                >
                  {sending ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Processing Dispatch...</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      <span>Dispatch Now (Send Immediately / Override Schedule)</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              // Previous round completed AND scheduled time has arrived (or immediate send)
              <button
                type="button"
                disabled={sending}
                onClick={handleTriggerSend}
                style={{
                  width: "100%",
                  padding: "11px 18px",
                  borderRadius: "8px",
                  backgroundColor: "#2563EB",
                  color: "#FFFFFF",
                  border: "none",
                  fontSize: "13.5px",
                  fontWeight: 700,
                  cursor: sending ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  boxShadow: "0 3px 8px rgba(37,99,235,0.25)",
                  transition: "all 0.15s ease"
                }}
              >
                {sending ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Processing Dispatch...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>
                      {effectivePlannedDate
                        ? `Dispatch Round ${roundNumber} Now (${selectedCount} Leads)`
                        : `Dispatch / Schedule Round ${roundNumber} (${selectedCount} Leads)`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live Interactive WhatsApp Mockup */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "14px",
            border: "1px solid #E2E8F0",
            padding: "16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            position: "sticky",
            top: "16px"
          }}
        >
          {/* Header & Sample Lead Selector */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Smartphone size={16} color="#059669" />
              <strong style={{ fontSize: "13px", color: "#0F172A" }}>Live WhatsApp Preview</strong>
            </div>

            {eligibleLeads.length > 1 && (
              <select
                value={previewLeadIndex}
                onChange={(e) => setPreviewLeadIndex(Number(e.target.value))}
                style={{
                  fontSize: "11px",
                  padding: "3px 6px",
                  borderRadius: "6px",
                  border: "1px solid #CBD5E1",
                  backgroundColor: "#FFFFFF",
                  color: "#334155"
                }}
              >
                {eligibleLeads.slice(0, 10).map((l, i) => (
                  <option key={l.id || i} value={i}>
                    Preview: {l.contactName || l.name || `Lead #${i + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Authentic WhatsApp Phone Screen Frame */}
          <div
            style={{
              borderRadius: "16px",
              border: "2px solid #E2E8F0",
              overflow: "hidden",
              backgroundColor: "#E5DDD5",
              backgroundImage: "radial-gradient(#CBD5E1 0.75px, transparent 0.75px)",
              backgroundSize: "12px 12px",
              display: "flex",
              flexDirection: "column",
              height: "480px"
            }}
          >
            {/* WhatsApp Top Green App Bar */}
            <div
              style={{
                backgroundColor: "#075E54",
                color: "#FFFFFF",
                padding: "8px 12px",
                display: "flex",
                alignItems: "center",
                gap: "10px"
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  backgroundColor: "#25D366",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "12px",
                  fontWeight: 700
                }}
              >
                {(sampleLead.contactName || "R").charAt(0).toUpperCase()}
              </div>

              <div style={{ flex: 1, overflow: "hidden" }}>
                <div
                  style={{
                    fontSize: "12.5px",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis"
                  }}
                >
                  {sampleLead.contactName || "Contact Name"}
                </div>
                <div style={{ fontSize: "10px", color: "#A7F3D0" }}>
                  online · {sampleLead.companyName || "Company"}
                </div>
              </div>
            </div>

            {/* Chat Body Canvas */}
            <div
              style={{
                flex: 1,
                padding: "14px 12px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "10px"
              }}
            >
              {/* WhatsApp Date Chip */}
              <div style={{ alignSelf: "center" }}>
                <span
                  style={{
                    backgroundColor: "rgba(255,255,255,0.85)",
                    padding: "3px 8px",
                    borderRadius: "10px",
                    fontSize: "10px",
                    fontWeight: 600,
                    color: "#54656F",
                    boxShadow: "0 1px 1px rgba(0,0,0,0.06)"
                  }}
                >
                  TODAY
                </span>
              </div>

              {/* Chat Bubble (Outgoing green message) */}
              <div
                style={{
                  alignSelf: "flex-end",
                  maxWidth: "92%",
                  backgroundColor: "#E7FFDB",
                  borderRadius: "10px 0 10px 10px",
                  padding: "8px 10px",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.12)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  position: "relative"
                }}
              >
                {/* Subject Header */}
                {subject && (
                  <div
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#075E54",
                      borderBottom: "1px dashed rgba(7,94,84,0.2)",
                      paddingBottom: "3px"
                    }}
                  >
                    📌 {renderLiveText(subject)}
                  </div>
                )}

                {/* Attachments inside bubble */}
                {attachments.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        style={{
                          backgroundColor: "#FFFFFF",
                          borderRadius: "6px",
                          padding: "5px 8px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "11px",
                          border: "1px solid #D1D5DB"
                        }}
                      >
                        {att.thumbnail ? (
                          <img
                            src={att.thumbnail}
                            alt=""
                            style={{ width: "20px", height: "20px", borderRadius: "3px", objectFit: "cover" }}
                          />
                        ) : (
                          renderFileIcon(att.category)
                        )}
                        <span
                          style={{
                            color: "#1E293B",
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            maxWidth: "180px"
                          }}
                        >
                          {att.name}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Body Text */}
                <div
                  style={{
                    fontSize: "12px",
                    color: "#111B21",
                    lineHeight: "1.45",
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word"
                  }}
                >
                  {body ? (
                    renderLiveText(body)
                  ) : (
                    <span style={{ color: "#9CA3AF", fontStyle: "italic" }}>
                      Message body will preview live here as you compose...
                    </span>
                  )}
                </div>

                {/* Timestamp & Double Blue Ticks */}
                <div
                  style={{
                    alignSelf: "flex-end",
                    display: "flex",
                    alignItems: "center",
                    gap: "3px",
                    fontSize: "9.5px",
                    color: "#667781"
                  }}
                >
                  <span>10:30 AM</span>
                  <CheckCheck size={13} color="#53BDEB" />
                </div>
              </div>
            </div>

            {/* Fake WhatsApp Message Bar */}
            <div
              style={{
                backgroundColor: "#F0F2F5",
                padding: "6px 10px",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}
            >
              <div
                style={{
                  flex: 1,
                  backgroundColor: "#FFFFFF",
                  borderRadius: "18px",
                  padding: "5px 12px",
                  fontSize: "11px",
                  color: "#94A3B8"
                }}
              >
                Type a message...
              </div>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#00A884",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <Send size={13} color="#FFFFFF" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full Screen Message Preview Modal */}
      <MessagePreviewModal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        subject={subject}
        body={body}
        channel={channel}
        attachments={attachments}
        sampleLead={sampleLead}
      />

      {/* Confirmation & Scheduling Modal */}
      <SendConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={(confirmData) => {
          setShowConfirmModal(false);
          onSendMessage?.(confirmData);
        }}
        roundNumber={roundNumber}
        selectedCount={selectedCount}
        subject={subject}
        channel={channel}
        attachmentCount={attachments.length}
        sending={sending}
        initialSendMode={sendMode}
      />
    </div>
  );
};
