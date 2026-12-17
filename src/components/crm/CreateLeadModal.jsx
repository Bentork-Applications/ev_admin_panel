import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { X, UserPlus, Building, AlertTriangle } from 'lucide-react';
import { crmService, extractDuplicateError } from "../../services/crmService";

const SOURCES = [
  { id: "indiamart", label: "IndiaMART" },
  { id: "website", label: "Website Inquiry" },
  { id: "phone_call", label: "Phone Call" },
  { id: "referral", label: "Referral" },
  { id: "exhibition", label: "Exhibition / Expo" },
  { id: "cold_call", label: "Cold Call" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Email" },
  { id: "other", label: "Other" }
];

const DESIGNATION_OPTIONS = [
  "Owner",
  "Director",
  "Manager",
  "Purchase Manager",
  "Procurement Head",
  "Engineer",
  "Sales",
  "Other"
];

const PRODUCT_INTEREST_OPTIONS = [
  "EV Charger",
  "AC Charger",
  "DC Charger",
  "Charging Station",
  "EV Battery",
  "Auto Battery",
  "Solar Battery",
  "Installation",
  "AMC / Service",
  "Software",
  "Other"
];

export const CreateLeadModal = ({ isOpen, onClose, onLeadCreated, showToast, onViewExistingLead }) => {
  const navigate = useNavigate();
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("indiamart");
  const [customSource, setCustomSource] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contactId, setContactId] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [designation, setDesignation] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [notes, setNotes] = useState("");
  const [nextFollowUpDate, setNextFollowUpDate] = useState("");

  // Product Interest / Requirement – Select all that apply
  const [selectedProducts, setSelectedProducts] = useState(["EV Charger"]);
  const [otherRequirement, setOtherRequirement] = useState("");

  const [companies, setCompanies] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactsError, setContactsError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Fetch companies on open
  useEffect(() => {
    if (!isOpen) return;

    const fetchCompanies = async () => {
      setLoadingCompanies(true);
      try {
        const data = await crmService.getAllCompanies();
        setCompanies(Array.isArray(data) ? data : []);
      } catch (err) {
        console.warn("Failed to fetch companies:", err);
      } finally {
        setLoadingCompanies(false);
      }
    };

    fetchCompanies();
  }, [isOpen]);

  // Fetch contacts whenever selected company changes
  useEffect(() => {
    if (!companyId) {
      setContacts([]);
      setContactId("");
      setContactsError(null);
      setLoadingContacts(false);
      return;
    }

    let isActive = true;
    const fetchContacts = async () => {
      setLoadingContacts(true);
      setContactsError(null);
      setContacts([]);
      try {
        const data = await crmService.getContactsByCompany(companyId);
        if (!isActive) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.content)
          ? data.content
          : Array.isArray(data?.data)
          ? data.data
          : [];
        setContacts(list);
      } catch (err) {
        if (!isActive) return;
        console.warn("Failed to fetch contacts for company:", err);
        setContacts([]);
        setContactsError(err?.message || "Failed to load contacts for the selected company.");
      } finally {
        if (isActive) {
          setLoadingContacts(false);
        }
      }
    };

    fetchContacts();
    return () => {
      isActive = false;
    };
  }, [companyId]);

  const handleCompanyChange = (newCompanyId) => {
    setCompanyId(newCompanyId);
    setContactId("");
    setContacts([]);
    setContactsError(null);

    if (newCompanyId) {
      const selectedComp = companies.find((c) => String(c.id) === String(newCompanyId));
      if (selectedComp?.name) {
        setCompanyName(selectedComp.name);
      }
    }
  };

  const handleContactSelect = (newContactId) => {
    setContactId(newContactId);
    if (!newContactId) return;
    const selectedContact = contacts.find((ct) => String(ct.id) === String(newContactId));
    if (selectedContact) {
      setContactName(selectedContact.name || selectedContact.contactName || "");
      if (selectedContact.phone) setContactPhone(selectedContact.phone);
      if (selectedContact.email) setContactEmail(selectedContact.email);
      if (selectedContact.designation) setDesignation(selectedContact.designation);
    }
  };

  const toggleProductInterest = (prod) => {
    setSelectedProducts((prev) => {
      if (prev.includes(prod)) {
        return prev.filter((p) => p !== prod);
      } else {
        return [...prev, prod];
      }
    });
  };

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast?.("Please enter a lead title", "error");
      return;
    }

    setSubmitting(true);
    try {
      // 1. Requirement 7: Frontend Duplicate Lead Validation
      const cleanPhone = (contactPhone || "").replace(/\D/g, "").slice(-10);
      const cleanEmail = (contactEmail || "").trim().toLowerCase();

      if (cleanPhone.length >= 10 || cleanEmail) {
        let duplicateFound = false;

        if (cleanPhone.length >= 10) {
          const searchRes = await crmService.searchLeadsByPhone(cleanPhone).catch(() => []);
          const leadList = Array.isArray(searchRes) ? searchRes : Array.isArray(searchRes?.content) ? searchRes.content : [];
          if (leadList.some((l) => (l.contactPhone || l.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone)) {
            duplicateFound = true;
          }
        }

        if (!duplicateFound && cleanEmail) {
          const allLeads = await crmService.getAllLeads().catch(() => []);
          const list = Array.isArray(allLeads) ? allLeads : Array.isArray(allLeads?.content) ? allLeads.content : [];
          if (list.some((l) => (l.contactEmail || l.email || "").trim().toLowerCase() === cleanEmail)) {
            duplicateFound = true;
          }
        }

        if (duplicateFound) {
          showToast?.("Duplicate lead already exists. A lead with this mobile number/email already exists.", "error");
          setSubmitting(false);
          return;
        }
      }

      // 2. Requirement 9: Product Interest & Other formatting
      let formattedProductInterest = selectedProducts.filter((p) => p !== "Other").join(", ");
      if (selectedProducts.includes("Other") && otherRequirement.trim()) {
        formattedProductInterest = formattedProductInterest
          ? `${formattedProductInterest}, Other: ${otherRequirement.trim()}`
          : `Other: ${otherRequirement.trim()}`;
      }

      const payload = {
        title: title.trim(),
        source: source === "other" ? (customSource.trim() || "other") : source,
        companyId: companyId ? Number(companyId) : null,
        companyName: companyName.trim() || null,
        contactId: contactId ? Number(contactId) : null,
        contactName: contactName.trim() || null,
        contactPhone: contactPhone.trim() || null,
        contactEmail: contactEmail.trim() || null,
        designation: designation.trim() || null,
        productInterest: formattedProductInterest || null,
        city: city.trim() || null,
        state: state.trim() || null,
        estimatedValue: estimatedValue ? parseFloat(estimatedValue) : null,
        notes: notes.trim() || null,
        nextFollowUpDate: nextFollowUpDate || null
      };

      setDuplicateWarning(null);
      await crmService.createLead(payload);
      showToast?.("Lead created successfully", "success");
      onLeadCreated?.();
      onClose();
    } catch (err) {
      console.error("Error creating lead:", err);
      const dup = extractDuplicateError(err);
      if (dup) {
        setDuplicateWarning(dup);
        showToast?.(dup.message, "warning");
      } else {
        showToast?.(err.message || "Failed to create lead", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.45)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        padding: "16px"
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "640px",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          overflow: "hidden"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "18px 24px",
            borderBottom: "1px solid #F3F4F6",
            backgroundColor: "#F8FAFC"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                backgroundColor: "#ECFDF5",
                color: "#10B981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <UserPlus size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#111827" }}>
                Create New Lead
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#6B7280" }}>
                Register a new prospect with Company, Contact & Product Requirements
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "#9CA3AF",
              cursor: "pointer",
              padding: "4px"
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: "20px 24px", overflowY: "auto", flex: 1 }}>
          {/* Duplicate Lead HTTP 409 Alert Banner */}
          {duplicateWarning && (
            <div
              style={{
                padding: "12px 16px",
                borderRadius: "8px",
                backgroundColor: "#FEF2F2",
                border: "1px solid #FECACA",
                marginBottom: "16px",
                display: "flex",
                alignItems: "flex-start",
                gap: "10px"
              }}
            >
              <AlertTriangle size={20} color="#DC2626" style={{ marginTop: "2px", flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#991B1B" }}>
                  Duplicate Lead Warning
                </div>
                <div style={{ fontSize: "12px", color: "#B91C1C", marginTop: "2px", lineHeight: 1.4 }}>
                  {duplicateWarning.duplicateField === "mobile"
                    ? "A lead with this mobile number already exists."
                    : duplicateWarning.duplicateField === "email"
                    ? "A lead with this email address already exists."
                    : duplicateWarning.message}
                  {duplicateWarning.existingLeadNumber && (
                    <span style={{ fontWeight: 600, marginLeft: "4px" }}>
                      (Lead #{duplicateWarning.existingLeadNumber})
                    </span>
                  )}
                </div>
                {duplicateWarning.existingLeadId && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onViewExistingLead) {
                        onViewExistingLead(duplicateWarning.existingLeadId);
                      } else {
                        navigate("/dashboard/crm/leads", {
                          state: {
                            selectedLeadId: duplicateWarning.existingLeadId,
                            openLeadId: duplicateWarning.existingLeadId
                          }
                        });
                      }
                    }}
                    style={{
                      marginTop: "8px",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "5px 12px",
                      borderRadius: "6px",
                      backgroundColor: "#DC2626",
                      color: "#ffffff",
                      border: "none",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    View Existing Lead
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Title */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
              Lead Title / Requirement Summary *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 60kW DC Fast Charger Enquiry for Commercial Hub"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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

          {/* Source & Estimated Value */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                Lead Source
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #D1D5DB",
                  fontSize: "13px",
                  backgroundColor: "#fff"
                }}
              >
                {SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              {source === "other" && (
                <input
                  type="text"
                  placeholder="Specify other source..."
                  value={customSource}
                  onChange={(e) => setCustomSource(e.target.value)}
                  style={{
                    width: "100%",
                    marginTop: "6px",
                    padding: "7px 10px",
                    borderRadius: "6px",
                    border: "1px solid #D1D5DB",
                    fontSize: "12px",
                    boxSizing: "border-box"
                  }}
                />
              )}
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                Estimated Deal Value (₹)
              </label>
              <input
                type="number"
                placeholder="e.g. 250000"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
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
          </div>

          {/* Section 1 & 2: Company Name & Contact Person */}
          <div
            style={{
              padding: "14px",
              backgroundColor: "#F8FAFC",
              borderRadius: "10px",
              border: "1px solid #E2E8F0",
              marginBottom: "14px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: 700, color: "#1E3A8A", marginBottom: "10px" }}>
              <Building size={16} /> Company & Contact Details
            </div>

            {/* Company Name & Associated Company */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Company Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Tata AutoComp / Enter company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Or Link Existing Company
                </label>
                <select
                  aria-label="Or Link Existing Company"
                  value={companyId}
                  onChange={(e) => handleCompanyChange(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    fontSize: "13px",
                    backgroundColor: "#fff"
                  }}
                  disabled={loadingCompanies}
                >
                  <option value="">
                    {loadingCompanies ? "Loading companies..." : "-- Select Company (Optional) --"}
                  </option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Link Existing Contact Dropdown (when a Company is selected) */}
            {companyId && (
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Select Existing Contact
                </label>
                <select
                  aria-label="Select Existing Contact"
                  value={contactId}
                  onChange={(e) => handleContactSelect(e.target.value)}
                  disabled={loadingContacts || Boolean(contactsError) || contacts.length === 0}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: contactsError ? "1px solid #FCA5A5" : "1px solid #CBD5E1",
                    fontSize: "13px",
                    backgroundColor: loadingContacts || contacts.length === 0 ? "#F1F5F9" : "#fff",
                    color: contactsError ? "#B91C1C" : "#111827"
                  }}
                >
                  {loadingContacts ? (
                    <option value="">Loading contacts...</option>
                  ) : contactsError ? (
                    <option value="">Failed to load contacts</option>
                  ) : contacts.length === 0 ? (
                    <option value="">No contacts available</option>
                  ) : (
                    <>
                      <option value="">-- Select Contact (Optional) --</option>
                      {contacts.map((ct) => {
                        const labelName = ct.name || ct.contactName || "Unnamed Contact";
                        const labelRole = ct.designation ? ` — ${ct.designation}` : "";
                        const labelPhone = ct.phone ? ` (${ct.phone})` : "";
                        return (
                          <option key={ct.id} value={ct.id}>
                            {labelName}{labelRole}{labelPhone}
                          </option>
                        );
                      })}
                    </>
                  )}
                </select>
                {contactsError && (
                  <div role="alert" style={{ fontSize: "11.5px", color: "#DC2626", marginTop: "4px", fontWeight: 500 }}>
                    {contactsError}
                  </div>
                )}
              </div>
            )}

            {/* Contact Person Name & Designation / Role */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Contact Person Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Sharma"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                />
              </div>

              {/* Requirement 2: Designation / Role (Optional) */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Designation / Role <span style={{ fontWeight: 400, color: "#64748B" }}>(Optional)</span>
                </label>
                <input
                  type="text"
                  list="lead-designation-options"
                  placeholder="e.g. Manager, Owner, Engineer"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                />
                <datalist id="lead-designation-options">
                  {DESIGNATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>

                {/* Quick selectable chips for designation */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "4px" }}>
                  {["Owner", "Director", "Manager", "Purchase Manager"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setDesignation(chip)}
                      style={{
                        border: "none",
                        backgroundColor: designation === chip ? "#DBEAFE" : "#F1F5F9",
                        color: designation === chip ? "#1D4ED8" : "#475569",
                        fontSize: "10px",
                        fontWeight: 600,
                        padding: "2px 6px",
                        borderRadius: "4px",
                        cursor: "pointer"
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Mobile & Email */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Mobile Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 9876543210"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="e.g. contact@company.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    fontSize: "13px",
                    boxSizing: "border-box"
                  }}
                />
              </div>
            </div>
          </div>

          {/* Requirement 9: Product Interest / Requirement – Select all that apply */}
          <div
            style={{
              padding: "14px",
              backgroundColor: "#F8FAFC",
              borderRadius: "10px",
              border: "1px solid #E2E8F0",
              marginBottom: "14px"
            }}
          >
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#0F172A", marginBottom: "8px" }}>
              Product Interest / Requirement – <span style={{ fontWeight: 500, color: "#2563EB" }}>Select all that apply</span>
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              {PRODUCT_INTEREST_OPTIONS.map((prod) => {
                const isChecked = selectedProducts.includes(prod);
                return (
                  <label
                    key={prod}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "6px 10px",
                      borderRadius: "6px",
                      backgroundColor: isChecked ? "#EFF6FF" : "#ffffff",
                      border: isChecked ? "1px solid #93C5FD" : "1px solid #E2E8F0",
                      fontSize: "12.5px",
                      fontWeight: isChecked ? 600 : 500,
                      color: isChecked ? "#1E40AF" : "#334155",
                      cursor: "pointer"
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleProductInterest(prod)}
                      style={{ cursor: "pointer" }}
                    />
                    <span>{prod}</span>
                  </label>
                );
              })}
            </div>

            {/* When Other is selected */}
            {selectedProducts.includes("Other") && (
              <div style={{ marginTop: "10px" }}>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>
                  Please specify other requirement:
                </label>
                <input
                  type="text"
                  placeholder="Other: e.g. Ultra Fast Heavy Fleet DC Station"
                  value={otherRequirement}
                  onChange={(e) => setOtherRequirement(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    border: "1px solid #93C5FD",
                    fontSize: "12.5px",
                    boxSizing: "border-box",
                    backgroundColor: "#FFFFFF"
                  }}
                />
              </div>
            )}
          </div>

          {/* Location: City & State */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                City
              </label>
              <input
                type="text"
                placeholder="e.g. Pune"
                value={city}
                onChange={(e) => setCity(e.target.value)}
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
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                State
              </label>
              <input
                type="text"
                placeholder="e.g. Maharashtra"
                value={state}
                onChange={(e) => setState(e.target.value)}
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
          </div>

          {/* Next Follow-up Date */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
              Next Follow-up Date
            </label>
            <input
              type="date"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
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

          {/* Notes */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
              Requirement Notes / Client Details
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Inquired about delivery schedules and warranty support..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid #D1D5DB",
                fontSize: "13px",
                boxSizing: "border-box",
                resize: "vertical"
              }}
            />
          </div>

          {/* Actions */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "1px solid #D1D5DB",
                backgroundColor: "#ffffff",
                color: "#374151",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: "9px 22px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#10B981",
                color: "#ffffff",
                fontSize: "13px",
                fontWeight: 600,
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.7 : 1,
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              {submitting ? "Adding Lead..." : "Add Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
