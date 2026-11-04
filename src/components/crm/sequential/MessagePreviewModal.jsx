import React from "react";
import {
  X,
  Eye,
  MessageSquare,
  Mail,
  Paperclip,
  CheckCheck,
  FileText,
  Image as ImageIcon,
  Film,
  File
} from "lucide-react";
import { formatFileSize } from "../../../utils/crmAttachmentUtils";

export const MessagePreviewModal = ({
  isOpen,
  onClose,
  subject = "",
  body = "",
  channel = "WHATSAPP",
  attachments = [],
  sampleLead = null
}) => {
  if (!isOpen) return null;

  // Substitute variables
  const replaceVariables = (text) => {
    if (!text) return "";
    const name = sampleLead?.contactName || sampleLead?.name || "Rajesh Verma";
    const company = sampleLead?.companyName || sampleLead?.company || "Apex EV Logistics";
    const city = sampleLead?.city || "Pune";
    const state = sampleLead?.state || "Maharashtra";
    const phone = sampleLead?.contactPhone || sampleLead?.phone || "+91 98765 43210";

    return text
      .replace(/\{\{contactName\}\}/gi, name)
      .replace(/\{\{companyName\}\}/gi, company)
      .replace(/\{\{city\}\}/gi, city)
      .replace(/\{\{state\}\}/gi, state)
      .replace(/\{\{contactPhone\}\}/gi, phone)
      .replace(/\{\{phone\}\}/gi, phone);
  };

  const renderedSubject = replaceVariables(subject);
  const renderedBody = replaceVariables(body);

  const renderAttachmentIcon = (cat) => {
    switch (cat) {
      case "image":
        return <ImageIcon size={14} color="#2563EB" />;
      case "pdf":
        return <FileText size={14} color="#DC2626" />;
      case "video":
        return <Film size={14} color="#7C3AED" />;
      default:
        return <File size={14} color="#64748B" />;
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        zIndex: 1450,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "580px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          maxHeight: "90vh"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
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
                borderRadius: "50%",
                backgroundColor: "#EFF6FF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <Eye size={18} color="#2563EB" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
                Live Message Preview
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748B" }}>
                Rendered with sample lead data (
                {sampleLead?.contactName || "Rajesh Verma"} · {sampleLead?.companyName || "Apex EV Logistics"}
                )
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{ background: "none", border: "none", color: "#64748B", cursor: "pointer", padding: "4px" }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: "24px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* WhatsApp Style Bubble if WhatsApp / BOTH */}
          {(channel === "WHATSAPP" || channel === "BOTH") && (
            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#166534", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                <MessageSquare size={14} color="#16A34A" />
                <span>WhatsApp Mobile Preview</span>
              </div>

              <div
                style={{
                  backgroundColor: "#EFEAE2",
                  borderRadius: "14px",
                  padding: "16px",
                  backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
                  backgroundSize: "16px 16px"
                }}
              >
                <div
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderRadius: "10px",
                    borderTopLeftRadius: "2px",
                    padding: "14px",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                    maxWidth: "85%",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px"
                  }}
                >
                  {renderedSubject && (
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>
                      *{renderedSubject}*
                    </div>
                  )}

                  <div style={{ fontSize: "13px", color: "#1E293B", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                    {renderedBody || "No message body defined."}
                  </div>

                  {attachments.length > 0 && (
                    <div
                      style={{
                        marginTop: "6px",
                        paddingTop: "6px",
                        borderTop: "1px solid #F1F5F9",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px"
                      }}
                    >
                      <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748B" }}>
                        📎 Attached Files ({attachments.length}):
                      </div>
                      {attachments.map((a, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            backgroundColor: "#F8FAFC",
                            padding: "6px 8px",
                            borderRadius: "6px",
                            fontSize: "11px",
                            border: "1px solid #E2E8F0"
                          }}
                        >
                          {renderAttachmentIcon(a.category)}
                          <span style={{ fontWeight: 600, color: "#334155" }}>{a.name}</span>
                          <span style={{ color: "#94A3B8", marginLeft: "auto" }}>
                            {formatFileSize(a.size)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      gap: "4px",
                      marginTop: "2px"
                    }}
                  >
                    <span style={{ fontSize: "10px", color: "#94A3B8" }}>
                      {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <CheckCheck size={13} color="#2563EB" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Email Preview if EMAIL or BOTH */}
          {(channel === "EMAIL" || channel === "BOTH") && (
            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#1D4ED8", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                <Mail size={14} color="#2563EB" />
                <span>Email Client Preview</span>
              </div>

              <div
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: "12px",
                  overflow: "hidden",
                  backgroundColor: "#FFFFFF"
                }}
              >
                <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderBottom: "1px solid #E2E8F0", fontSize: "12px" }}>
                  <div style={{ color: "#64748B" }}>
                    <strong>Subject:</strong> {renderedSubject || "(No subject)"}
                  </div>
                  <div style={{ color: "#64748B", marginTop: "3px" }}>
                    <strong>To:</strong> {sampleLead?.contactEmail || "rajesh@apexev.com"}
                  </div>
                </div>

                <div style={{ padding: "16px", fontSize: "13px", color: "#1E293B", whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                  {renderedBody}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: "14px 24px", borderTop: "1px solid #E2E8F0", display: "flex", justifyContent: "flex-end", backgroundColor: "#FAFBFD" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 18px",
              borderRadius: "8px",
              backgroundColor: "#0F172A",
              border: "none",
              fontSize: "12.5px",
              fontWeight: 600,
              color: "#FFFFFF",
              cursor: "pointer"
            }}
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
};
