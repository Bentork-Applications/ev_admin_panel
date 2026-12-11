import { apiClient } from "./apiClient";

/**
 * Safely parses API error responses to detect duplicate lead (HTTP 409) conditions.
 * Extracts duplicateField, existingLeadId, existingLeadNumber, and a user-friendly message.
 */
export const extractDuplicateError = (error) => {
  if (!error) return null;
  const data = error.details || error.response?.data || (typeof error === "object" ? error : null);
  const status = error.status || error.response?.status || data?.status;

  if (status === 409 || data?.duplicateField || (data?.message && /already exists|duplicate/i.test(data.message))) {
    const rawMsg = (data?.message || error.message || "").toString();
    const duplicateField =
      data?.duplicateField ||
      (/mobile|phone/i.test(rawMsg) ? "mobile" : /email/i.test(rawMsg) ? "email" : "");
    const existingLeadId = data?.existingLeadId || data?.leadId || null;
    const existingLeadNumber = data?.existingLeadNumber || data?.leadNumber || null;

    let friendlyMessage = data?.message;
    if (!friendlyMessage || friendlyMessage.startsWith("Server error") || /error creating lead/i.test(friendlyMessage)) {
      if (duplicateField === "mobile") {
        friendlyMessage = `A lead with this mobile number already exists${existingLeadNumber ? ` (${existingLeadNumber})` : ""}.`;
      } else if (duplicateField === "email") {
        friendlyMessage = `A lead with this email address already exists${existingLeadNumber ? ` (${existingLeadNumber})` : ""}.`;
      } else {
        friendlyMessage = `A duplicate lead already exists in the system${existingLeadNumber ? ` (${existingLeadNumber})` : ""}.`;
      }
    }

    return {
      status: 409,
      message: friendlyMessage,
      duplicateField,
      existingLeadId,
      existingLeadNumber
    };
  }
  return null;
};

/**
 * CRM Service - handles all API communication for Bentork Sales CRM.
 * Consumes live backend endpoints defined in CrmDashboardController, CrmLeadController,
 * CrmCompanyController, CrmContactController, CrmOpportunityController,
 * CrmQuotationController, and CrmActivityController.
 */
export const crmService = {
  // ==================== DASHBOARD ====================
  getDashboardKPIs: async () => {
    return await apiClient.get("/crm/dashboard/kpis");
  },

  // ==================== LEADS ====================
  getAllLeads: async () => {
    return await apiClient.get("/crm/leads/all");
  },

  getMyLeads: async () => {
    return await apiClient.get("/crm/leads/my-leads");
  },

  getLeadById: async (id) => {
    return await apiClient.get(`/crm/leads/${id}`);
  },

  createLead: async (leadData) => {
    return await apiClient.post("/crm/leads/create", leadData);
  },

  updateLead: async (id, leadData) => {
    return await apiClient.put(`/crm/leads/${id}`, leadData);
  },

  deleteLead: async (id) => {
    return await apiClient.delete(`/crm/leads/${id}`);
  },

  updateLeadStatus: async (id, status) => {
    return await apiClient.put(`/crm/leads/${id}/status`, { status });
  },

  requestLeadLost: async (id, lostData = {}) => {
    const finalReason = (
      lostData.lostReason ||
      lostData.reason ||
      lostData.lost_reason ||
      ""
    ).trim();
    const notes = (lostData.notes || lostData.lostNotes || lostData.customReason || "").trim();
    const combinedReason = notes && finalReason && notes !== finalReason && !finalReason.includes(notes)
      ? `${finalReason} - ${notes}`
      : (finalReason || notes || "Other");

    // LostRequestDTO maps @JsonAlias({"reason", "notes", "remark"}) to lostReason.
    // Sending "notes": "" would overwrite lostReason with empty string in Jackson!
    return await apiClient.post(`/crm/leads/${id}/lost-request`, {
      lostReason: combinedReason
    });
  },

  approveLeadLost: async (id, actionData = {}) => {
    const adminNotes = (actionData.adminNotes || actionData.notes || "Approved by Admin").trim();
    const payload = {
      adminNotes: adminNotes,
      notes: adminNotes,
      action: "APPROVE"
    };
    const query = new URLSearchParams({ adminNotes, notes: adminNotes }).toString();
    try {
      return await apiClient.put(`/crm/leads/${id}/approve-lost?${query}`, payload);
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        return await apiClient.put(`/crm/leads/${id}/status`, { status: "LOST" });
      }
      throw err;
    }
  },

  revokeLeadLost: async (id, actionData = {}) => {
    const adminNotes = (actionData.adminNotes || actionData.notes || "Revoked by Admin").trim();
    const payload = {
      adminNotes: adminNotes,
      notes: adminNotes,
      action: "REVOKE"
    };
    const query = new URLSearchParams({ adminNotes, notes: adminNotes }).toString();
    try {
      return await apiClient.put(`/crm/leads/${id}/revoke-lost?${query}`, payload);
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        return await apiClient.put(`/crm/leads/${id}/status`, { status: "CONTACTED" });
      }
      throw err;
    }
  },

  getPendingLostLeads: async () => {
    try {
      const res = await apiClient.get("/crm/leads/pending-lost");
      return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        const allLeads = await crmService.getAllLeads().catch(() => []);
        const list = Array.isArray(allLeads) ? allLeads : Array.isArray(allLeads?.content) ? allLeads.content : [];
        return list.filter((l) => (l.status || "").toUpperCase() === "LOST" || l.lostStatus === "PENDING_APPROVAL" || (l.notes || "").includes("[Lost Reason:"));
      }
      throw err;
    }
  },

  convertLeadToOpportunity: async (id) => {
    return await apiClient.put(`/crm/leads/${id}/convert`, {});
  },

  combinedCallAndLead: async (combinedData) => {
    return await apiClient.post("/crm/leads/combined-call", combinedData);
  },

  getOverdueFollowUps: async () => {
    return await apiClient.get("/crm/leads/overdue-followups");
  },

  searchLeadsByPhone: async (phone) => {
    return await apiClient.get(`/crm/leads/search?phone=${encodeURIComponent(phone)}`);
  },

  // ==================== COMPANIES ====================
  getAllCompanies: async () => {
    return await apiClient.get("/crm/companies/all");
  },

  getAllCompaniesPaged: async (page = 0, size = 20) => {
    return await apiClient.get(`/crm/companies/all?paged=true&page=${page}&size=${size}`);
  },

  getCompanyById: async (id) => {
    return await apiClient.get(`/crm/companies/${id}`);
  },

  getCompany360: async (id) => {
    return await apiClient.get(`/crm/companies/${id}/360`);
  },

  createCompany: async (companyData) => {
    return await apiClient.post("/crm/companies/create", companyData);
  },

  updateCompany: async (id, companyData) => {
    return await apiClient.put(`/crm/companies/${id}/update`, companyData);
  },

  searchCompanies: async (query) => {
    return await apiClient.get(`/crm/companies/search?query=${encodeURIComponent(query)}`);
  },

  deactivateCompany: async (id) => {
    return await apiClient.delete(`/crm/companies/${id}`);
  },

  // ==================== CONTACTS ====================
  createContact: async (contactData) => {
    return await apiClient.post("/crm/contacts/create", contactData);
  },

  updateContact: async (id, contactData) => {
    try {
      return await apiClient.put(`/crm/contacts/${id}/update`, contactData);
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        return await apiClient.put(`/crm/contacts/${id}`, contactData);
      }
      throw err;
    }
  },

  deleteContact: async (id) => {
    return await apiClient.delete(`/crm/contacts/${id}`);
  },

  getAllContacts: async () => {
    return await apiClient.get("/crm/contacts/all");
  },

  getContactsByCompany: async (companyId) => {
    return await apiClient.get(`/crm/contacts/company/${companyId}`);
  },

  searchContactByPhone: async (phone) => {
    return await apiClient.get(`/crm/contacts/search?phone=${encodeURIComponent(phone)}`);
  },

  findExistingContact: async ({ phone = "", email = "" } = {}) => {
    const normalizeTenDigits = (val) => {
      const digits = String(val || "").replace(/\D/g, "");
      return digits.length >= 10 ? digits.slice(-10) : digits;
    };
    const cleanPhone = normalizeTenDigits(phone);
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanPhone && !cleanEmail) return null;

    // 1. Primary phone search endpoint
    if (cleanPhone) {
      try {
        const direct = await apiClient.get(`/crm/contacts/search?phone=${encodeURIComponent(cleanPhone)}`);
        if (direct && direct.id) return direct;
      } catch {
        // Continue to contacts/leads fallback lookup
      }
    }

    // 2. Search Contacts directory by normalized phone (+91/91-agnostic) or case-insensitive email
    try {
      const contactsRes = await apiClient.get("/crm/contacts/all");
      const contacts = Array.isArray(contactsRes)
        ? contactsRes
        : Array.isArray(contactsRes?.content)
          ? contactsRes.content
          : Array.isArray(contactsRes?.data)
            ? contactsRes.data
            : [];
      const contactMatch = contacts.find((c) => {
        const cp = normalizeTenDigits(c.phone || c.mobile || c.mobileNumber);
        const ce = String(c.email || "").trim().toLowerCase();
        return (cleanPhone && cp && cp === cleanPhone) || (cleanEmail && ce && ce === cleanEmail);
      });
      if (contactMatch && contactMatch.id) return contactMatch;
    } catch {
      // Continue to leads lookup
    }

    // 3. Search Leads directory for Lead-linked contacts
    try {
      const leadsRes = await apiClient.get("/crm/leads/all");
      const leads = Array.isArray(leadsRes)
        ? leadsRes
        : Array.isArray(leadsRes?.content)
          ? leadsRes.content
          : Array.isArray(leadsRes?.data)
            ? leadsRes.data
            : [];
      const leadMatch = leads.find((l) => {
        const lp = normalizeTenDigits(l.contactPhone || l.phone);
        const le = String(l.contactEmail || l.email || "").trim().toLowerCase();
        return (cleanPhone && lp && lp === cleanPhone) || (cleanEmail && le && le === cleanEmail);
      });
      if (leadMatch) {
        return {
          id: leadMatch.contactId || leadMatch.id,
          contactId: leadMatch.contactId || null,
          leadId: leadMatch.id,
          name: leadMatch.contactName || leadMatch.title || "Existing Lead Contact",
          phone: leadMatch.contactPhone || leadMatch.phone || "",
          email: leadMatch.contactEmail || leadMatch.email || "",
          designation: leadMatch.designation || "",
          companyName: leadMatch.companyName || "",
          companyId: leadMatch.companyId || null,
          industry: leadMatch.industry || "",
          isLeadMatch: true
        };
      }
    } catch {
      // Ignore lookup failure
    }

    return null;
  },

  // ==================== OPPORTUNITIES ====================
  getKanbanData: async () => {
    return await apiClient.get("/crm/opportunities/kanban");
  },

  getAllOpportunities: async () => {
    return await apiClient.get("/crm/opportunities/all");
  },

  getOpportunityById: async (id) => {
    return await apiClient.get(`/crm/opportunities/${id}`);
  },

  createOpportunity: async (opportunityData) => {
    return await apiClient.post("/crm/opportunities/create", opportunityData);
  },

  updateOpportunity: async (id, opportunityData) => {
    return await apiClient.put(`/crm/opportunities/${id}`, opportunityData);
  },

  deleteOpportunity: async (id) => {
    return await apiClient.delete(`/crm/opportunities/${id}`);
  },

  updateOpportunityStage: async (id, stageData) => {
    // stageData: { stage: string, lostReason?: string }
    return await apiClient.put(`/crm/opportunities/${id}/stage`, stageData);
  },

  requestOpportunityLost: async (id, lostData = {}) => {
    const finalReason = (
      lostData.lostReason ||
      lostData.reason ||
      lostData.lost_reason ||
      ""
    ).trim();
    const notes = (lostData.notes || lostData.lostNotes || lostData.customReason || "").trim();
    const combinedReason = notes && finalReason && notes !== finalReason && !finalReason.includes(notes)
      ? `${finalReason} - ${notes}`
      : (finalReason || notes || "Other");

    // LostRequestDTO maps @JsonAlias({"reason", "notes", "remark"}) to lostReason.
    // Sending "notes": "" would overwrite lostReason with empty string in Jackson!
    return await apiClient.post(`/crm/opportunities/${id}/lost-request`, {
      lostReason: combinedReason
    });
  },

  approveOpportunityLost: async (id, actionData = {}) => {
    const adminNotes = (actionData.adminNotes || actionData.notes || "Approved by Admin").trim();
    const payload = {
      adminNotes: adminNotes,
      notes: adminNotes,
      action: "APPROVE"
    };
    const query = new URLSearchParams({ adminNotes, notes: adminNotes }).toString();
    try {
      return await apiClient.put(`/crm/opportunities/${id}/approve-lost?${query}`, payload);
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        return await apiClient.put(`/crm/opportunities/${id}/stage`, { stage: "LOST" });
      }
      throw err;
    }
  },

  revokeOpportunityLost: async (id, actionData = {}) => {
    const adminNotes = (actionData.adminNotes || actionData.notes || "Revoked by Admin").trim();
    const payload = {
      adminNotes: adminNotes,
      notes: adminNotes,
      action: "REVOKE"
    };
    const query = new URLSearchParams({ adminNotes, notes: adminNotes }).toString();
    try {
      return await apiClient.put(`/crm/opportunities/${id}/revoke-lost?${query}`, payload);
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        return await apiClient.put(`/crm/opportunities/${id}/stage`, { stage: "NEGOTIATION", lostReason: null });
      }
      throw err;
    }
  },

  getPendingLostOpportunities: async () => {
    try {
      const res = await apiClient.get("/crm/opportunities/pending-lost");
      return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        const allOpps = await crmService.getAllOpportunities().catch(() => []);
        const list = Array.isArray(allOpps) ? allOpps : Array.isArray(allOpps?.content) ? allOpps.content : [];
        return list.filter((o) => (o.stage || "").toUpperCase() === "LOST" || o.lostStatus === "PENDING_APPROVAL" || o.lostReason);
      }
      throw err;
    }
  },

  getPipelineValue: async () => {
    return await apiClient.get("/crm/opportunities/pipeline-value");
  },

  // ==================== QUOTATIONS ====================
  getQuotationsPaged: async (page = 0, size = 20) => {
    return await apiClient.get(`/crm/quotations/all?paged=true&page=${page}&size=${size}`);
  },

  getAllQuotations: async () => {
    return await apiClient.get("/crm/quotations/all");
  },

  createQuotation: async (quotationData) => {
    return await apiClient.post("/crm/quotations/create", quotationData);
  },

  updateQuotation: async (id, quotationData) => {
    return await apiClient.put(`/crm/quotations/${id}`, quotationData);
  },

  deleteQuotation: async (id) => {
    return await apiClient.delete(`/crm/quotations/${id}`);
  },

  getQuotationById: async (id) => {
    return await apiClient.get(`/crm/quotations/${id}`);
  },

  sendQuotation: async (id) => {
    return await apiClient.put(`/crm/quotations/${id}/send`, {});
  },

  acceptQuotation: async (id) => {
    return await apiClient.put(`/crm/quotations/${id}/accept`, {});
  },

  rejectQuotation: async (id) => {
    return await apiClient.put(`/crm/quotations/${id}/reject`, {});
  },

  convertToOrder: async (quotationId) => {
    return await apiClient.post(`/crm/quotations/${quotationId}/convert-to-order`, {});
  },

  getQuotationsForOpportunity: async (oppId) => {
    return await apiClient.get(`/crm/quotations/opportunity/${oppId}`);
  },

  // ==================== ORDERS & PAYMENTS ====================
  getOrderPayments: async (orderId) => {
    const res = await apiClient.get(`/crm/orders/${orderId}/payments`);
    return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
  },

  recordOrderPayment: async (orderId, payload) => {
    // Primary CRM payment endpoint: POST /api/crm/orders/{id}/payments with CrmRecordPaymentDTO { amount, paymentMethod, referenceNumber, notes }
    const normalizedPayload = typeof payload === "number"
      ? { amount: payload }
      : {
        amount: payload?.amount,
        paymentMethod: payload?.paymentMethod,
        referenceNumber: payload?.referenceNumber,
        notes: payload?.notes
      };
    try {
      return await apiClient.post(`/crm/orders/${orderId}/payments`, normalizedPayload);
    } catch (err) {
      if (err.status === 404 || err.status === 405) {
        return await apiClient.put(`/orders/sales/${orderId}/record-payment`, { amount: normalizedPayload.amount });
      }
      throw err;
    }
  },

  // ==================== ACTIVITIES ====================
  logActivity: async (activityData = {}) => {
    // 1. Normalize activity type (call, meeting, email, follow_up, note)
    const rawType = (activityData.activityType || "").toLowerCase().trim();
    let activityType = "note";
    let extraPrefix = "";

    if (["call", "meeting", "email", "follow_up", "note", "whatsapp_outbound", "whatsapp_inbound", "campaign_message"].includes(rawType)) {
      activityType = rawType;
    } else if (rawType === "whatsapp") {
      activityType = "whatsapp_outbound";
    }

    // 2. Format subject & notes
    const rawSubject = (activityData.subject || "").trim();
    const subject = rawSubject || `${activityType.charAt(0).toUpperCase() + activityType.slice(1)} Activity`;
    let notes = (activityData.notes || "").trim();
    if (extraPrefix && !notes.startsWith(extraPrefix)) {
      notes = `${extraPrefix}${notes}`;
    }

    // 3. Clean numeric entity IDs (must be positive integer, else omit)
    const cleanId = (val) => {
      const num = Number(val);
      return Number.isInteger(num) && num > 0 ? num : undefined;
    };

    const leadId = cleanId(activityData.leadId);
    const companyId = cleanId(activityData.companyId);
    const contactId = cleanId(activityData.contactId);
    const opportunityId = cleanId(activityData.opportunityId);

    // 4. Sanitize durationMinutes
    let durationMinutes = undefined;
    if (activityData.durationMinutes !== undefined && activityData.durationMinutes !== null && activityData.durationMinutes !== "") {
      const dur = parseInt(activityData.durationMinutes, 10);
      if (!isNaN(dur) && dur >= 0) {
        durationMinutes = dur;
      }
    }

    // 5. Sanitize followUpDate (strictly YYYY-MM-DD for backend LocalDate.parse)
    let followUpDate = undefined;
    if (activityData.followUpDate) {
      const rawDateStr = String(activityData.followUpDate).trim();
      const match = rawDateStr.match(/^(\d{4}-\d{2}-\d{2})/);
      if (match) {
        followUpDate = match[1];
      }
    }

    // 6. Sanitize activityDate (strictly YYYY-MM-DD'T'HH:mm:ss for backend LocalDateTime.parse)
    // Note: If invalid or not passed, omit so backend defaults safely to LocalDateTime.now()
    let activityDate = undefined;
    if (activityData.activityDate) {
      if (activityData.activityDate instanceof Date) {
        activityDate = activityData.activityDate.toISOString().split(".")[0];
      } else if (typeof activityData.activityDate === "string") {
        const cleanStr = activityData.activityDate.trim().replace("Z", "");
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(cleanStr)) {
          activityDate = cleanStr;
        } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+/.test(cleanStr)) {
          activityDate = cleanStr.split(".")[0];
        }
      }
    }

    // 7. Sanitize callOutcome (only valid if activityType is 'call')
    let callOutcome = undefined;
    if (activityType === "call" && activityData.callOutcome) {
      const outcome = String(activityData.callOutcome).toLowerCase().trim();
      const validOutcomes = ["interested", "call_back", "meeting_scheduled", "no_answer", "not_interested", "wrong_number"];
      if (validOutcomes.includes(outcome)) {
        callOutcome = outcome;
      } else {
        callOutcome = "interested";
      }
    }

    // Build strict DTO matching backend LogActivityDTO.java
    const payload = {
      activityType,
      subject,
      ...(notes ? { notes } : {}),
      ...(callOutcome ? { callOutcome } : {}),
      ...(durationMinutes !== undefined ? { durationMinutes } : {}),
      ...(leadId !== undefined ? { leadId } : {}),
      ...(companyId !== undefined ? { companyId } : {}),
      ...(contactId !== undefined ? { contactId } : {}),
      ...(opportunityId !== undefined ? { opportunityId } : {}),
      ...(followUpDate ? { followUpDate } : {}),
      ...(activityDate ? { activityDate } : {})
    };

    return await apiClient.post("/crm/activities/log", payload);
  },

  getActivitySummary: async (myOnly = false, adminId = null) => {
    const params = new URLSearchParams();
    if (myOnly) params.append("myOnly", "true");
    if (adminId) params.append("adminId", adminId);
    const qs = params.toString();
    return await apiClient.get(`/crm/activities/summary${qs ? `?${qs}` : ""}`);
  },

  getFollowUps: async (bucket = "all", page = 0, size = 20, myOnly = false, adminId = null) => {
    const params = new URLSearchParams();
    if (bucket) params.append("bucket", bucket);
    params.append("page", String(page));
    params.append("size", String(size));
    if (myOnly) params.append("myOnly", "true");
    if (adminId) params.append("adminId", adminId);
    return await apiClient.get(`/crm/activities/follow-ups?${params.toString()}`);
  },

  getAllActivities: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "") {
        params.append(key, String(val));
      }
    });
    const qs = params.toString();
    return await apiClient.get(`/crm/activities/all${qs ? `?${qs}` : ""}`);
  },

  rescheduleActivity: async (id, payload) => {
    return await apiClient.put(`/crm/activities/${id}/reschedule`, payload);
  },

  completeActivity: async (id, payload = {}) => {
    return await apiClient.put(`/crm/activities/${id}/complete`, payload);
  },

  getActivitiesForLead: async (leadId) => {
    return await apiClient.get(`/crm/activities/lead/${leadId}`);
  },

  getActivitiesForCompany: async (companyId) => {
    return await apiClient.get(`/crm/activities/company/${companyId}`);
  },

  getActivitiesForOpportunity: async (oppId) => {
    return await apiClient.get(`/crm/activities/opportunity/${oppId}`);
  },

  getTodayActivities: async () => {
    return await apiClient.get("/crm/activities/my-today");
  },

  getActivitiesHistory: async () => {
    try {
      const today = await apiClient.get("/crm/activities/my-today");
      return Array.isArray(today) ? today : [];
    } catch {
      return [];
    }
  },

  completeTask: async (activityId, payload = {}) => {
    return await apiClient.put(`/crm/activities/${activityId}/complete`, payload);
  },

  updateTaskStatus: async (activityId, status) => {
    return await apiClient.put(`/crm/activities/${activityId}/status`, { status });
  },

  // ==================== BULK LEAD ACTIONS & IMPORT ====================
  bulkAssignLeads: async (leadIds, targetOwnerAdminId) => {
    // 1. Sanitize and validate lead IDs
    const rawIds = Array.isArray(leadIds) ? leadIds : [leadIds];
    const sanitizedLeadIds = rawIds
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0);

    if (sanitizedLeadIds.length === 0) {
      throw new Error("At least one valid lead ID is required for assignment.");
    }

    // 2. Sanitize and validate target owner admin ID
    const sanitizedOwnerId = Number(targetOwnerAdminId);
    if (!Number.isInteger(sanitizedOwnerId) || sanitizedOwnerId <= 0) {
      throw new Error("Please select a valid sales administrator.");
    }

    return await apiClient.post("/crm/leads/bulk-assign", {
      leadIds: sanitizedLeadIds,
      targetOwnerAdminId: sanitizedOwnerId
    });
  },

  bulkTagLeads: async (leadIds, tags) => {
    return await apiClient.post("/crm/leads/bulk-tag", { leadIds, tags });
  },

  importLeadsFile: async (fileOrFormData) => {
    let formData;
    if (fileOrFormData instanceof FormData) {
      formData = fileOrFormData;
    } else {
      formData = new FormData();
      formData.append("file", fileOrFormData);
    }
    return await apiClient.upload("/crm/leads/import", formData);
  },

  importLeadsCsv: async (fileOrFormData) => {
    return await crmService.importLeadsFile(fileOrFormData);
  },

  // ==================== REQUIREMENTS ====================
  getAllRequirements: async () => {
    try {
      const res = await apiClient.get("/crm/requirements");
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  getRequirementById: async (id) => {
    return await apiClient.get(`/crm/requirements/${id}`);
  },

  getRequirementsByCompany: async (companyId) => {
    try {
      const res = await apiClient.get(`/crm/requirements/company/${companyId}`);
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  createRequirement: async (requirementData) => {
    return await apiClient.post("/crm/requirements", requirementData);
  },

  updateRequirement: async (id, requirementData) => {
    return await apiClient.put(`/crm/requirements/${id}`, requirementData);
  },

  deleteRequirement: async (id) => {
    return await apiClient.delete(`/crm/requirements/${id}`);
  },

  // ==================== CAMPAIGNS ====================
  getAllCampaigns: async () => {
    try {
      const res = await apiClient.get("/crm/campaigns");
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  getCampaignById: async (id) => {
    return await apiClient.get(`/crm/campaigns/${id}`);
  },

  createCampaign: async (campaignData) => {
    return await apiClient.post("/crm/campaigns", campaignData);
  },

  updateCampaignStatus: async (id, status) => {
    return await apiClient.put(`/crm/campaigns/${id}/status`, { status });
  },

  sendCampaign: async (id) => {
    return await apiClient.post(`/crm/campaigns/${id}/send`, {});
  },

  attachAudienceSegment: async (campaignId, segmentId) => {
    return await apiClient.post(`/crm/campaigns/${campaignId}/add-from-segment/${segmentId}`, {});
  },

  getCampaignRecipients: async (id) => {
    return await apiClient.get(`/crm/campaigns/${id}/recipients`);
  },

  addCampaignRecipients: async (id, recipientsData) => {
    return await apiClient.post(`/crm/campaigns/${id}/recipients`, recipientsData);
  },

  /**
   * Update an existing campaign.
   * Endpoint: PUT /api/crm/campaigns/{id}
   * @param {number|string} id - Campaign ID
   * @param {Object} campaignData - Partial<UpdateCampaignDTO>
   * @param {string} [campaignData.name] - Display name
   * @param {string} [campaignData.type] - "OFFER" | "POST" | "NEWSLETTER" | "WHATSAPP_OUTREACH"
   * @param {string} [campaignData.channel] - "EMAIL" | "WHATSAPP" | "BOTH"
   * @param {string} [campaignData.subject] - Subject / Headline
   * @param {string} [campaignData.messageBody] - Message template
   * @param {string} [campaignData.description] - Internal notes / JSON metadata
   * @param {string} [campaignData.objective] - Business objective
   * @param {string} [campaignData.scheduledDate] - YYYY-MM-DD
   * @param {string} [campaignData.startDate] - YYYY-MM-DD
   * @param {string} [campaignData.endDate] - YYYY-MM-DD
   * @param {string} [campaignData.timezone] - Default "Asia/Kolkata"
   * @param {string} [campaignData.sendMode] - "MANUAL" | "AUTOMATIC" | "HYBRID"
   * @param {number} [campaignData.targetAudienceSegmentId] - Segment ID
   * @param {number} [campaignData.ownerAdminId] - Owner Admin ID
   * @param {string} [campaignData.status] - "DRAFT" | "SCHEDULED" | "ACTIVE" | "PAUSED"
   * @returns {Promise<Object>} Updated CampaignResponse
   */
  updateCampaign: async (id, campaignData) => {
    return await apiClient.put(`/crm/campaigns/${id}`, campaignData);
  },

  // ==================== SEQUENTIAL / WHATSAPP CAMPAIGNS ====================
  getWhatsAppCampaignDashboard: async () => {
    try {
      return await apiClient.get("/crm/whatsapp-campaigns/dashboard");
    } catch {
      return null;
    }
  },

  getWhatsAppCampaigns: async (status, page = 0, size = 50) => {
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      params.append("page", page);
      params.append("size", size);
      const res = await apiClient.get(`/crm/whatsapp-campaigns?${params.toString()}`);
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.content)) return res.content;
      if (Array.isArray(res?.data)) return res.data;
      return [];
    } catch {
      return [];
    }
  },

  getWhatsAppCampaignById: async (id) => {
    return await apiClient.get(`/crm/whatsapp-campaigns/${id}`);
  },

  createWhatsAppCampaign: async (data) => {
    return await apiClient.post("/crm/whatsapp-campaigns", data);
  },

  updateWhatsAppCampaign: async (id, data) => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${id}`, data);
  },

  activateWhatsAppCampaign: async (id) => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${id}/activate`, {});
  },

  pauseWhatsAppCampaign: async (id, reason = "MANUAL_PAUSE") => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${id}/pause`, { reason });
  },

  resumeWhatsAppCampaign: async (id) => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${id}/resume`, {});
  },

  cancelWhatsAppCampaign: async (id) => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${id}/cancel`, {});
  },

  getWhatsAppCampaignReport: async (id) => {
    try {
      return await apiClient.get(`/crm/whatsapp-campaigns/${id}/report`);
    } catch {
      return null;
    }
  },

  getWhatsAppCampaignDueRounds: async () => {
    try {
      const res = await apiClient.get("/crm/whatsapp-campaigns/due-rounds");
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  getWhatsAppCampaignAuditLog: async (id, page = 0, size = 50) => {
    try {
      return await apiClient.get(`/crm/whatsapp-campaigns/${id}/audit-log?page=${page}&size=${size}`);
    } catch {
      return null;
    }
  },

  // Campaign Leads / Membership
  getWhatsAppCampaignMembers: async (campaignId, status, page = 0, size = 100) => {
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      params.append("page", page);
      params.append("size", size);
      const res = await apiClient.get(`/crm/whatsapp-campaigns/${campaignId}/leads?${params.toString()}`);
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.content)) return res.content;
      if (Array.isArray(res?.data)) return res.data;
      return [];
    } catch {
      return [];
    }
  },

  addLeadsToWhatsAppCampaign: async (campaignId, leadIds, targetOwnerAdminId) => {
    return await apiClient.post(`/crm/whatsapp-campaigns/${campaignId}/leads`, {
      leadIds,
      targetOwnerAdminId
    });
  },

  previewWhatsAppCampaignImport: async (campaignId, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return await apiClient.upload(`/crm/whatsapp-campaigns/${campaignId}/leads/import/preview`, formData);
  },

  confirmWhatsAppCampaignImport: async (campaignId, importData) => {
    return await apiClient.post(`/crm/whatsapp-campaigns/${campaignId}/leads/import/confirm`, importData);
  },

  pauseCampaignMembership: async (campaignId, membershipId, reason = "MANUAL") => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${campaignId}/leads/${membershipId}/pause`, { reason });
  },

  resumeCampaignMembership: async (campaignId, membershipId) => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${campaignId}/leads/${membershipId}/resume`, {});
  },

  removeCampaignMembership: async (campaignId, membershipId) => {
    return await apiClient.delete(`/crm/whatsapp-campaigns/${campaignId}/leads/${membershipId}`);
  },

  // Campaign Rounds
  getWhatsAppCampaignRounds: async (campaignId) => {
    try {
      const res = await apiClient.get(`/crm/whatsapp-campaigns/${campaignId}/rounds`);
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  getWhatsAppCampaignRoundById: async (campaignId, roundId) => {
    return await apiClient.get(`/crm/whatsapp-campaigns/${campaignId}/rounds/${roundId}`);
  },

  createWhatsAppCampaignRound: async (campaignId, roundData) => {
    return await apiClient.post(`/crm/whatsapp-campaigns/${campaignId}/rounds`, roundData);
  },

  updateWhatsAppCampaignRound: async (campaignId, roundId, roundData) => {
    return await apiClient.put(`/crm/whatsapp-campaigns/${campaignId}/rounds/${roundId}`, roundData);
  },

  deleteWhatsAppCampaignRound: async (campaignId, roundId) => {
    return await apiClient.delete(`/crm/whatsapp-campaigns/${campaignId}/rounds/${roundId}`);
  },

  sendWhatsAppCampaignRound: async (campaignId, roundId) => {
    return await apiClient.post(`/crm/whatsapp-campaigns/${campaignId}/rounds/${roundId}/send`, {});
  },

  retryWhatsAppCampaignFailedMessages: async (campaignId, roundId, messageIds = null) => {
    return await apiClient.post(`/crm/whatsapp-campaigns/${campaignId}/rounds/${roundId}/retry`, {
      messageIds
    });
  },

  getWhatsAppCampaignRoundMessages: async (campaignId, roundId, page = 0, size = 50) => {
    try {
      return await apiClient.get(`/crm/whatsapp-campaigns/${campaignId}/rounds/${roundId}/messages?page=${page}&size=${size}`);
    } catch {
      return null;
    }
  },

  // ==================== AUDIENCE ====================
  buildAudience: async (filterData) => {
    return await apiClient.post("/crm/audience/build", filterData);
  },

  getAudienceSegments: async () => {
    try {
      const res = await apiClient.get("/crm/audience/segments");
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  saveAudienceSegment: async (segmentData) => {
    return await apiClient.post("/crm/audience/segments", segmentData);
  },

  deleteAudienceSegment: async (id) => {
    return await apiClient.delete(`/crm/audience/segments/${id}`);
  },

  // ==================== INDIAMART ====================
  getIndiaMartLeads: async (params = {}) => {
    try {
      const qs = new URLSearchParams();
      if (params.paged !== undefined) qs.append("paged", String(params.paged));
      if (params.page !== undefined) qs.append("page", String(params.page));
      if (params.size !== undefined) qs.append("size", String(params.size));
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const res = await apiClient.get(`/crm/indiamart/leads${query}`);
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.content)) return res.content;
      if (Array.isArray(res?.data)) return res.data;
    } catch {
      // Fallback to searching all leads for source IndiaMART
    }
    try {
      const all = await apiClient.get("/crm/leads/all");
      return Array.isArray(all) ? all.filter((l) => (l.source || "").toUpperCase() === "INDIAMART") : [];
    } catch {
      return [];
    }
  },

  syncIndiaMart: async () => {
    return await apiClient.post("/crm/indiamart/sync", {});
  },

  // ==================== REPORTS & ANALYTICS ====================
  getConversionReport: async () => {
    try {
      return await apiClient.get("/crm/reports/conversions");
    } catch {
      return null;
    }
  },

  getRevenueReport: async () => {
    try {
      return await apiClient.get("/crm/reports/revenue");
    } catch {
      return null;
    }
  },

  getPerformanceReport: async (adminId) => {
    try {
      if (!adminId) return null;
      return await apiClient.get(`/crm/reports/performance/${adminId}`);
    } catch {
      return null;
    }
  },

  getLeadRevenueTrend: async (period = "monthly", year = null, months = null, adminId = null) => {
    const params = new URLSearchParams();
    if (period) params.append("period", period);
    if (year) params.append("year", String(year));
    if (months) params.append("months", String(months));
    if (adminId) params.append("adminId", String(adminId));
    const qs = params.toString();
    return await apiClient.get(`/crm/analytics/lead-revenue-trend${qs ? `?${qs}` : ""}`);
  },

  getCurrentSalesTarget: async () => {
    return await apiClient.get("/crm/targets/current");
  },

  // ==================== SETTINGS & MASTER DATA ====================
  getAllSettings: async () => {
    try {
      const res = await apiClient.get("/crm/settings");
      return res || [];
    } catch {
      return [];
    }
  },

  updateSetting: async (key, value) => {
    return await apiClient.put(`/crm/settings/${encodeURIComponent(key)}`, { settingValue: String(value) });
  },

  getAutomations: async () => {
    try {
      let res;
      try {
        res = await apiClient.get("/crm/settings/automation");
      } catch (err) {
        if (err.status === 404) {
          res = await apiClient.get("/crm/settings/automations");
        } else {
          throw err;
        }
      }
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      return list.map((item) => {
        let parsedPayload = {};
        if (item.actionPayload) {
          try {
            parsedPayload = typeof item.actionPayload === "string" ? JSON.parse(item.actionPayload) : item.actionPayload;
          } catch {
            parsedPayload = {};
          }
        }
        return {
          id: item.id,
          name: item.name || item.title,
          title: item.title || item.name,
          desc: item.description || item.desc,
          description: item.description || item.desc,
          trigger: item.triggerEvent || item.trigger || "lead_no_activity",
          triggerEvent: item.triggerEvent || item.trigger || "LEAD_NO_ACTIVITY",
          actionType: item.actionType || "create_task",
          actionPayload: item.actionPayload,
          actionSubject: parsedPayload.actionSubject || item.actionSubject || "",
          targetStatus: parsedPayload.targetStatus || item.targetStatus || "",
          conditionDays: parsedPayload.conditionDays ?? item.conditionDays ?? 7,
          active: item.isActive !== undefined ? item.isActive : (item.active !== undefined ? item.active : true),
          isActive: item.isActive !== undefined ? item.isActive : (item.active !== undefined ? item.active : true)
        };
      });
    } catch {
      return [];
    }
  },

  createAutomation: async (ruleData) => {
    const payload = {
      name: (ruleData.name || ruleData.title || "").trim(),
      description: ruleData.description || ruleData.desc || "",
      triggerEvent: ruleData.triggerEvent || ruleData.trigger || "LEAD_NO_ACTIVITY",
      actionType: ruleData.actionType || "CREATE_TASK",
      actionPayload: typeof ruleData.actionPayload === "string"
        ? ruleData.actionPayload
        : JSON.stringify({
          conditionDays: ruleData.conditionDays ?? 7,
          actionSubject: ruleData.actionSubject || "",
          targetStatus: ruleData.targetStatus || ""
        }),
      isActive: ruleData.isActive !== undefined ? ruleData.isActive : (ruleData.active !== undefined ? ruleData.active : true)
    };
    try {
      return await apiClient.post("/crm/settings/automation", payload);
    } catch (err) {
      if (err.status === 404) {
        return await apiClient.post("/crm/settings/automations", payload);
      }
      throw err;
    }
  },

  updateAutomation: async (id, ruleData) => {
    const payload = {
      name: (ruleData.name || ruleData.title || "").trim(),
      description: ruleData.description || ruleData.desc || "",
      triggerEvent: ruleData.triggerEvent || ruleData.trigger || "LEAD_NO_ACTIVITY",
      actionType: ruleData.actionType || "CREATE_TASK",
      actionPayload: typeof ruleData.actionPayload === "string"
        ? ruleData.actionPayload
        : JSON.stringify({
          conditionDays: ruleData.conditionDays ?? 7,
          actionSubject: ruleData.actionSubject || "",
          targetStatus: ruleData.targetStatus || ""
        }),
      isActive: ruleData.isActive !== undefined ? ruleData.isActive : (ruleData.active !== undefined ? ruleData.active : true)
    };
    try {
      return await apiClient.put(`/crm/settings/automation/${id}`, payload);
    } catch (err) {
      if (err.status === 404) {
        return await apiClient.put(`/crm/settings/automations/${id}`, payload);
      }
      throw err;
    }
  },

  deleteAutomation: async (id) => {
    try {
      return await apiClient.delete(`/crm/settings/automation/${id}`);
    } catch (err) {
      if (err.status === 404) {
        return await apiClient.delete(`/crm/settings/automations/${id}`);
      }
      throw err;
    }
  },

  executeAutomations: async () => {
    try {
      return await apiClient.post("/crm/settings/automation/execute", {});
    } catch (err) {
      if (err.status === 404) {
        return await apiClient.post("/crm/settings/automations/execute", {});
      }
      throw err;
    }
  },

  // ==================== ADMIN NOTIFICATIONS ====================
  getMyAdminNotifications: async (fallbackAdminId) => {
    try {
      const res = await apiClient.get("/admin/notifications/my");
      return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
    } catch (err) {
      if ((err.status === 404 || err.status === 405) && fallbackAdminId) {
        const res = await apiClient.get(`/admin/notifications/${fallbackAdminId}`);
        return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
      }
      if (err.status === 404) return [];
      throw err;
    }
  },

  getAdminNotifications: async (adminId) => {
    if (!adminId) return [];
    try {
      const res = await apiClient.get(`/admin/notifications/${adminId}`);
      return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
    } catch (err) {
      if (err.status === 404) return [];
      throw err;
    }
  },

  markAdminNotificationRead: async (id) => {
    if (!id) return;
    return await apiClient.put(`/admin/notifications/mark-read/${id}`, {});
  }
};
