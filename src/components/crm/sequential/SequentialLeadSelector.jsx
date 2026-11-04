import React, { useState, useMemo } from "react";
import {
  Search,
  Filter,
  ArrowUpDown,
  CheckSquare,
  Square,
  Users,
  User,
  Building,
  Phone,
  Mail,
  MapPin,
  Save,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Info,
  Calendar,
  Clock
} from "lucide-react";
import {
  formatFollowUpDate,
  formatFollowUpTime
} from "../../../utils/sequentialScheduleUtils";

export const SequentialLeadSelector = ({
  roundNumber = 1,
  eligibleLeads = [],
  selectedLeadIds = [],
  onSelectionChange,
  onSaveSelection,
  isLocked = false,
  isCompleted = false,
  previousRoundCount = null,
  saving = false
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc"); // "asc" | "desc"
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Derive unique states and cities from eligible leads
  const availableStates = useMemo(() => {
    const set = new Set();
    eligibleLeads.forEach((l) => {
      if (l.state) set.add(l.state);
    });
    return ["ALL", ...Array.from(set).sort()];
  }, [eligibleLeads]);

  const availableCities = useMemo(() => {
    const set = new Set();
    eligibleLeads.forEach((l) => {
      if (l.city) set.add(l.city);
    });
    return ["ALL", ...Array.from(set).sort()];
  }, [eligibleLeads]);

  const availableStatuses = useMemo(() => {
    const set = new Set();
    eligibleLeads.forEach((l) => {
      if (l.status) set.add(l.status.toUpperCase());
    });
    return ["ALL", ...Array.from(set).sort()];
  }, [eligibleLeads]);

  // Filter and sort eligible leads
  const filteredLeads = useMemo(() => {
    return eligibleLeads
      .filter((lead) => {
        // Search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const name = (lead.contactName || lead.name || lead.title || "").toLowerCase();
          const phone = (lead.contactPhone || lead.phone || "").toLowerCase();
          const company = (lead.companyName || lead.company || "").toLowerCase();
          const email = (lead.contactEmail || lead.email || "").toLowerCase();
          const city = (lead.city || "").toLowerCase();
          const state = (lead.state || "").toLowerCase();

          const matches =
            name.includes(q) ||
            phone.includes(q) ||
            company.includes(q) ||
            email.includes(q) ||
            city.includes(q) ||
            state.includes(q);
          if (!matches) return false;
        }

        // Status
        if (statusFilter !== "ALL") {
          const s = (lead.status || "NEW").toUpperCase();
          if (s !== statusFilter) return false;
        }

        // State
        if (stateFilter !== "ALL" && lead.state !== stateFilter) return false;

        // City
        if (cityFilter !== "ALL" && lead.city !== cityFilter) return false;

        return true;
      })
      .sort((a, b) => {
        let valA = "";
        let valB = "";

        if (sortField === "name") {
          valA = (a.contactName || a.name || a.title || "").toLowerCase();
          valB = (b.contactName || b.name || b.title || "").toLowerCase();
        } else if (sortField === "company") {
          valA = (a.companyName || a.company || "").toLowerCase();
          valB = (b.companyName || b.company || "").toLowerCase();
        } else if (sortField === "city") {
          valA = (a.city || "").toLowerCase();
          valB = (b.city || "").toLowerCase();
        } else if (sortField === "status") {
          valA = (a.status || "NEW").toLowerCase();
          valB = (b.status || "NEW").toLowerCase();
        }

        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [eligibleLeads, searchQuery, statusFilter, stateFilter, cityFilter, sortField, sortOrder]);

  // Selected lead set for fast lookups
  const selectedSet = useMemo(() => new Set(selectedLeadIds), [selectedLeadIds]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredLeads.length / pageSize) || 1;
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLeads.slice(start, start + pageSize);
  }, [filteredLeads, currentPage, pageSize]);

  // Handlers for selection
  const handleToggleLead = (id) => {
    if (isCompleted || isLocked) return;
    const next = new Set(selectedSet);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    const eligibleIdSet = new Set(eligibleLeads.map((l) => l.id));
    const safeSelected = Array.from(next).filter((i) => eligibleIdSet.has(i));
    onSelectionChange(safeSelected);
  };

  const handleSelectAllFiltered = () => {
    if (isCompleted || isLocked) return;
    const next = new Set(selectedSet);
    filteredLeads.forEach((l) => next.add(l.id));
    const eligibleIdSet = new Set(eligibleLeads.map((l) => l.id));
    const safeSelected = Array.from(next).filter((i) => eligibleIdSet.has(i));
    onSelectionChange(safeSelected);
  };

  const handleDeselectAllFiltered = () => {
    if (isCompleted || isLocked) return;
    const next = new Set(selectedSet);
    filteredLeads.forEach((l) => next.delete(l.id));
    onSelectionChange(Array.from(next));
  };

  const handleInvertFiltered = () => {
    if (isCompleted || isLocked) return;
    const next = new Set(selectedSet);
    filteredLeads.forEach((l) => {
      if (next.has(l.id)) {
        next.delete(l.id);
      } else {
        next.add(l.id);
      }
    });
    const eligibleIdSet = new Set(eligibleLeads.map((l) => l.id));
    const safeSelected = Array.from(next).filter((i) => eligibleIdSet.has(i));
    onSelectionChange(safeSelected);
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const areAllFilteredSelected =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedSet.has(l.id));
  const isSomeFilteredSelected =
    filteredLeads.some((l) => selectedSet.has(l.id)) && !areAllFilteredSelected;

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
      {/* 1. Header & Context Banner */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "14px"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
              Round {roundNumber} Contact Selection
            </h3>

            {/* Selected Count Pill */}
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                padding: "3px 10px",
                borderRadius: "12px",
                backgroundColor: "#EFF6FF",
                color: "#1D4ED8",
                border: "1px solid #BFDBFE"
              }}
            >
              {selectedLeadIds.length} of {eligibleLeads.length} Selected
            </span>

            {isCompleted && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: "10px",
                  backgroundColor: "#DCFCE7",
                  color: "#166534",
                  border: "1px solid #BBF7D0"
                }}
              >
                LOCKED (COMPLETED)
              </span>
            )}

            {isLocked && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: "10px",
                  backgroundColor: "#F1F5F9",
                  color: "#64748B",
                  border: "1px solid #CBD5E1"
                }}
              >
                LOCKED (PARENT ROUND NOT COMPLETED)
              </span>
            )}
          </div>

          {/* Cascading Context Subtext */}
          <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#64748B" }}>
            {roundNumber === 1 ? (
              <span>
                Initial outreach batch of <strong>{eligibleLeads.length}</strong> imported leads. Select the contacts to receive Round 1 message.
              </span>
            ) : (
              <span>
                <strong>Strict Cascade Rule:</strong> Only the <strong>{eligibleLeads.length}</strong> contacts selected in Round {roundNumber - 1} are eligible for Round {roundNumber}.
              </span>
            )}
          </p>
        </div>

        {/* Save Selection Button */}
        {!isCompleted && !isLocked && onSaveSelection && (
          <button
            type="button"
            onClick={onSaveSelection}
            disabled={saving}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              backgroundColor: "#2563EB",
              color: "#FFFFFF",
              border: "none",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "0 2px 4px rgba(37,99,235,0.2)"
            }}
          >
            <Save size={14} />
            <span>{saving ? "Saving Selection..." : `Save Selection (${selectedLeadIds.length})`}</span>
          </button>
        )}
      </div>

      {/* 2. Previous-Round Context Banner */}
      {roundNumber > 1 && (
        <div
          style={{
            backgroundColor: "#F8FAFC",
            border: "1px solid #E2E8F0",
            borderRadius: "10px",
            padding: "10px 14px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "12px",
            color: "#475569"
          }}
        >
          <Info size={16} color="#2563EB" style={{ flexShrink: 0 }} />
          <div>
            Showing leads filtered from <strong>Round {roundNumber - 1}</strong>.
            {previousRoundCount !== null && (
              <span> Round {roundNumber - 1} had {previousRoundCount} contacts selected.</span>
            )}
            {" "}Contacts unchecked in this round will not advance to Round {roundNumber + 1}.
          </div>
        </div>
      )}

      {/* 3. Search & Filter Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          backgroundColor: "#F8FAFC",
          padding: "10px 12px",
          borderRadius: "10px",
          border: "1px solid #E2E8F0"
        }}
      >
        {/* Left: Search input */}
        <div style={{ position: "relative", minWidth: "240px", flex: "1 1 240px" }}>
          <Search
            size={14}
            color="#94A3B8"
            style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search leads by name, company, phone, city..."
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

        {/* Filter Dropdowns */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: "6px",
              border: "1px solid #CBD5E1",
              fontSize: "12px",
              backgroundColor: "#FFFFFF",
              color: "#334155"
            }}
          >
            <option value="ALL">All Statuses ({availableStatuses.length - 1})</option>
            {availableStatuses.filter((s) => s !== "ALL").map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          {/* State Filter */}
          {availableStates.length > 2 && (
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                fontSize: "12px",
                backgroundColor: "#FFFFFF",
                color: "#334155"
              }}
            >
              <option value="ALL">All States</option>
              {availableStates.filter((s) => s !== "ALL").map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          )}

          {/* City Filter */}
          {availableCities.length > 2 && (
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                fontSize: "12px",
                backgroundColor: "#FFFFFF",
                color: "#334155"
              }}
            >
              <option value="ALL">All Cities</option>
              {availableCities.filter((s) => s !== "ALL").map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
        </div>

        {/* Quick Bulk Selection Buttons */}
        {!isCompleted && !isLocked && (
          <div style={{ display: "flex", gap: "6px", marginLeft: "auto" }}>
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              style={{
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                backgroundColor: "#FFFFFF",
                fontSize: "11.5px",
                fontWeight: 600,
                color: "#2563EB",
                cursor: "pointer"
              }}
            >
              Select All ({filteredLeads.length})
            </button>

            <button
              type="button"
              onClick={handleDeselectAllFiltered}
              style={{
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                backgroundColor: "#FFFFFF",
                fontSize: "11.5px",
                fontWeight: 600,
                color: "#64748B",
                cursor: "pointer"
              }}
            >
              Deselect All
            </button>

            <button
              type="button"
              onClick={handleInvertFiltered}
              style={{
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                backgroundColor: "#FFFFFF",
                fontSize: "11.5px",
                fontWeight: 600,
                color: "#475569",
                cursor: "pointer"
              }}
            >
              Invert
            </button>
          </div>
        )}
      </div>

      {/* 4. Leads Table */}
      <div
        style={{
          border: "1px solid #E2E8F0",
          borderRadius: "10px",
          overflow: "hidden"
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569" }}>
                <th style={{ width: "40px", padding: "10px 14px", textAlign: "left" }}>
                  <input
                    type="checkbox"
                    disabled={isCompleted || isLocked || filteredLeads.length === 0}
                    checked={areAllFilteredSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isSomeFilteredSelected;
                    }}
                    onChange={(e) => {
                      if (e.target.checked) {
                        handleSelectAllFiltered();
                      } else {
                        handleDeselectAllFiltered();
                      }
                    }}
                    style={{ width: "15px", height: "15px", cursor: isCompleted || isLocked ? "not-allowed" : "pointer" }}
                  />
                </th>

                <th
                  onClick={() => handleSort("name")}
                  style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600, cursor: "pointer" }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <span>Contact Name</span>
                    <ArrowUpDown size={12} color="#94A3B8" />
                  </div>
                </th>

                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Mobile Number</th>

                <th
                  onClick={() => handleSort("company")}
                  style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600, cursor: "pointer" }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <span>Company Name</span>
                    <ArrowUpDown size={12} color="#94A3B8" />
                  </div>
                </th>

                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Assigned Person</th>

                <th
                  onClick={() => handleSort("city")}
                  style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600, cursor: "pointer" }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <span>Location</span>
                    <ArrowUpDown size={12} color="#94A3B8" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort("status")}
                  style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600, cursor: "pointer" }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <span>CRM Status</span>
                    <ArrowUpDown size={12} color="#94A3B8" />
                  </div>
                </th>

                <th style={{ padding: "10px 14px", textAlign: "left", fontWeight: 600 }}>Next Follow-Up</th>

                <th style={{ padding: "10px 14px", textAlign: "center", fontWeight: 600 }}>Action</th>
              </tr>
            </thead>

            <tbody>
              {paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "40px 16px", color: "#64748B" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                      <AlertCircle size={28} color="#94A3B8" />
                      <strong style={{ fontSize: "14px", color: "#334155" }}>No Eligible Leads Found</strong>
                      <p style={{ margin: 0, fontSize: "12px", maxWidth: "340px" }}>
                        {searchQuery.trim() || statusFilter !== "ALL" || stateFilter !== "ALL" || cityFilter !== "ALL"
                          ? "No leads matched your search or filter criteria. Try clearing filters."
                          : roundNumber > 1
                          ? `No contacts were selected in Round ${roundNumber - 1}. Only contacts selected in the previous round are eligible for this round.`
                          : "No leads were imported for this campaign."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => {
                  const isChecked = selectedSet.has(lead.id);
                  const name = lead.contactName || lead.name || lead.title || `Lead #${lead.id}`;
                  const phone = lead.contactPhone || lead.phone || "—";
                  const company = lead.companyName || lead.company || "—";
                  const location = [lead.city, lead.state].filter(Boolean).join(", ") || "—";
                  const status = (lead.status || "NEW").toUpperCase();

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => handleToggleLead(lead.id)}
                      style={{
                        backgroundColor: isChecked ? "#F0F7FF" : "#FFFFFF",
                        borderBottom: "1px solid #F1F5F9",
                        cursor: isCompleted || isLocked ? "default" : "pointer",
                        transition: "background-color 0.1s ease"
                      }}
                    >
                      <td style={{ padding: "10px 14px" }} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          disabled={isCompleted || isLocked}
                          checked={isChecked}
                          onChange={() => handleToggleLead(lead.id)}
                          style={{ width: "15px", height: "15px", cursor: isCompleted || isLocked ? "not-allowed" : "pointer" }}
                        />
                      </td>

                      <td style={{ padding: "10px 14px", fontWeight: 600, color: "#0F172A" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div
                            style={{
                              width: "26px",
                              height: "26px",
                              borderRadius: "50%",
                              backgroundColor: isChecked ? "#DBEAFE" : "#F1F5F9",
                              color: isChecked ? "#1D4ED8" : "#64748B",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "11px",
                              fontWeight: 700,
                              flexShrink: 0
                            }}
                          >
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <span>{name}</span>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px", color: "#334155" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                          <Phone size={12} color="#059669" />
                          <span>{phone}</span>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px", color: "#334155" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                          <Building size={12} color="#64748B" />
                          <span>{company}</span>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px", color: "#475569" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                          <User size={12} color="#64748B" />
                          <span style={{ fontWeight: 500 }}>
                            {lead.ownerAdminName || lead.assignedTo || "Unassigned"}
                          </span>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px", color: "#64748B" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <MapPin size={12} color="#94A3B8" />
                          <span>{location}</span>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "10px",
                            backgroundColor:
                              status === "NEW"
                                ? "#EFF6FF"
                                : status === "CONTACTED"
                                ? "#FEF3C7"
                                : status === "QUALIFIED"
                                ? "#DCFCE7"
                                : "#F1F5F9",
                            color:
                              status === "NEW"
                                ? "#1D4ED8"
                                : status === "CONTACTED"
                                ? "#92400E"
                                : status === "QUALIFIED"
                                ? "#15803D"
                                : "#475569"
                          }}
                        >
                          {status}
                        </span>
                      </td>

                      {/* Next Follow-Up Date & Time */}
                      <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                        {(() => {
                          const rawDate = lead.nextFollowUpDate || lead.followUpDate;
                          const rawTime = lead.nextFollowUpTime || lead.followUpTime;
                          const hasDate = Boolean(rawDate && String(rawDate).trim() !== "" && String(rawDate) !== "null");
                          const hasTime = Boolean(rawTime && String(rawTime).trim() !== "" && String(rawTime) !== "null");

                          if (!hasDate && !hasTime) {
                            return (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "2px 7px",
                                  borderRadius: "6px",
                                  backgroundColor: "#F1F5F9",
                                  color: "#64748B",
                                  border: "1px solid #E2E8F0",
                                  fontSize: "11px",
                                  fontWeight: 500
                                }}
                              >
                                <Clock size={11} color="#94A3B8" />
                                <span>Not Scheduled</span>
                              </span>
                            );
                          }

                          const formattedDate = hasDate ? formatFollowUpDate(rawDate) : "Not Scheduled";
                          const formattedTime = hasTime ? formatFollowUpTime(rawTime) : "Not Scheduled";

                          return (
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11.5px", fontWeight: 600, color: "#0F172A" }}>
                                <Calendar size={11} color="#2563EB" />
                                <span>{formattedDate}</span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: hasTime ? "#475569" : "#94A3B8" }}>
                                <Clock size={11} color="#94A3B8" />
                                <span>{formattedTime}</span>
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      <td style={{ padding: "10px 14px", textAlign: "center" }}>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: isChecked ? "#16A34A" : "#94A3B8"
                          }}
                        >
                          {isChecked ? "Included" : "Excluded"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredLeads.length > 0 && (
          <div
            style={{
              padding: "10px 16px",
              borderTop: "1px solid #E2E8F0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: "#FAFBFD",
              fontSize: "12px",
              color: "#64748B",
              flexWrap: "wrap",
              gap: "8px"
            }}
          >
            <div>
              Showing {(currentPage - 1) * pageSize + 1}–{Math.min(filteredLeads.length, currentPage * pageSize)} of {filteredLeads.length} leads
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: "2px 6px",
                    borderRadius: "4px",
                    border: "1px solid #CBD5E1",
                    fontSize: "11.5px",
                    backgroundColor: "#fff"
                  }}
                >
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div style={{ display: "flex", gap: "4px" }}>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: currentPage === 1 ? "#F1F5F9" : "#FFFFFF",
                    cursor: currentPage === 1 ? "not-allowed" : "pointer"
                  }}
                >
                  <ChevronLeft size={13} />
                </button>

                <span style={{ padding: "0 6px", fontWeight: 600 }}>
                  {currentPage} / {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: currentPage >= totalPages ? "#F1F5F9" : "#FFFFFF",
                    cursor: currentPage >= totalPages ? "not-allowed" : "pointer"
                  }}
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
