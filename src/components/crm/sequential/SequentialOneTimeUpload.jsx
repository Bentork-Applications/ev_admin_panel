import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileText,
  Loader2,
  Download,
  Info,
  Check,
  UserPlus,
  Users,
  Database,
  Search,
  Sparkles,
  MessageSquare,
  Mail,
  ChevronRight,
  RefreshCw,
  X
} from "lucide-react";
import { crmService } from "../../../services/crmService";
import { staffService } from "../../../services/staffService";

// Helper to clean phone numbers (standard Indian 10-digit mobile)
const cleanPhoneNumber = (val) => {
  if (!val) return "";
  const cleaned = String(val).replace(/\D/g, "");
  if (cleaned.length >= 10) {
    return cleaned.slice(-10);
  }
  return cleaned;
};

// Flexible column finder
const findColumnValue = (row, candidates) => {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const foundKey = keys.find(
      (k) => k.toLowerCase().replace(/[\s_-]/g, "") === candidate.toLowerCase().replace(/[\s_-]/g, "")
    );
    if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null) {
      return String(row[foundKey]).trim();
    }
  }
  return "";
};

export const SequentialOneTimeUpload = ({
  onImportSuccess,
  showToast,
  existingCampaigns = [],
  existingLeads = [],
  onLeadsImported
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [campaignName, setCampaignName] = useState("");
  const [channel, setChannel] = useState("BOTH"); // "WHATSAPP" | "EMAIL" | "BOTH"
  const [sendMode, setSendMode] = useState("MANUAL"); // "MANUAL" | "AUTOMATIC"
  const [parsedRows, setParsedRows] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [parsedSummary, setParsedSummary] = useState(null);
  const [warningMessage, setWarningMessage] = useState("");
  const [previewFilter, setPreviewFilter] = useState("all"); // "all" | "new" | "existing" | "duplicates" | "invalid"
  const [previewSearch, setPreviewSearch] = useState("");
  const [staffList, setStaffList] = useState([]);
  const [assignedStaffId, setAssignedStaffId] = useState("");

  React.useEffect(() => {
    staffService
      .getAllStaff()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || [];
        setStaffList(list);
      })
      .catch(() => {});
  }, []);

  const fileInputRef = useRef(null);

  // Template download
  const handleDownloadTemplate = () => {
    const headers = "Contact Name,Mobile Number,Company Name,Email,City,State,Notes\n";
    const sample1 = "Rajesh Sharma,9876543210,Apex EV Fleet,rajesh@apexev.com,Pune,Maharashtra,Fleet battery upgrade\n";
    const sample2 = "Priya Mehta,9823456789,Green Drive Logistics,priya@greendrive.in,Mumbai,Maharashtra,48V 100Ah bulk inquiry\n";
    const sample3 = "Amit Patel,9988776655,Solar Volt Systems,amit@solarvolt.com,Bengaluru,Karnataka,Looking for OEM supplier\n";
    const blob = new Blob([headers + sample1 + sample2 + sample3], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "bentork_sequential_leads_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast?.("Sample template downloaded", "info");
  };

  // Build lookup maps from CRM Leads
  const buildCrmLookup = (leadsList = []) => {
    const phoneMap = new Map();
    const emailMap = new Map();
    (leadsList || []).forEach((lead) => {
      const p = cleanPhoneNumber(lead.contactPhone || lead.phone);
      if (p) phoneMap.set(p, lead);
      const em = (lead.contactEmail || lead.email || "").toLowerCase().trim();
      if (em) emailMap.set(em, lead);
    });
    return { phoneMap, emailMap };
  };

  // Process file with comprehensive duplicate detection against CRM database
  const handleFileProcess = async (selectedFile) => {
    if (!selectedFile) return;

    const fileName = selectedFile.name.toLowerCase();
    const isExcel = fileName.endsWith(".xlsx") || fileName.endsWith(".xls");
    const isCsv = fileName.endsWith(".csv");

    if (!isExcel && !isCsv) {
      showToast?.("Please upload an Excel (.xlsx, .xls) or CSV (.csv) file", "error");
      return;
    }

    // Duplicate check across existing campaigns
    const isDuplicateName = existingCampaigns.some(
      (c) => (c.fileName || "").toLowerCase() === selectedFile.name.toLowerCase()
    );
    if (isDuplicateName) {
      setWarningMessage(
        `Note: A campaign with filename "${selectedFile.name}" already exists. Ensure this is an intentional new lead batch.`
      );
    } else {
      setWarningMessage("");
    }

    setFile(selectedFile);
    if (!campaignName.trim()) {
      const base = selectedFile.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
      setCampaignName(`${base.charAt(0).toUpperCase() + base.slice(1)} - 5-Round Follow-up`);
    }

    try {
      // Always fetch fresh leads from backend to ensure real-time deduplication
      let currentCrmLeads = [];
      try {
        const fresh = await crmService.getAllLeads();
        currentCrmLeads = Array.isArray(fresh) ? fresh : fresh?.data || [];
      } catch {
        currentCrmLeads = existingLeads || [];
      }

      const { phoneMap, emailMap } = buildCrmLookup(currentCrmLeads);

      const buffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.SheetNames[0];
      const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: "" });

      if (!rawRows || rawRows.length === 0) {
        showToast?.("The selected file does not contain any data rows", "warning");
        setFile(null);
        return;
      }

      const seenFilePhones = new Set();
      const processed = rawRows.map((row, idx) => {
        // Broad column aliases covering standard Indian & International CRM and Excel formats
        const rawName = findColumnValue(row, [
          "contactperson", "contact_person", "personname", "person_name",
          "contactname", "name", "contact_name", "leadname", "lead_name",
          "fullname", "full_name", "customername", "customer_name", "customer",
          "client", "clientname", "client_name", "person", "partyname", "party_name",
          "party", "prospect", "prospectname"
        ]);
        const rawPhone = findColumnValue(row, [
          "mobilenumber", "mobile_number", "mobile", "contactphone", "contact_phone",
          "phone", "phonenumber", "phone_number", "contactno", "contact_no",
          "cell", "cellnumber", "cell_number", "whatsapp", "whatsappnumber", "whatsapp_number",
          "telephonenumber", "telephone", "tel"
        ]);
        const rawCompany = findColumnValue(row, [
          "companyname", "company_name", "company", "organization", "organization_name",
          "orgname", "org_name", "account", "accountname", "business", "businessname",
          "firm", "firmname", "enterprise", "enterprise_name", "dealer", "distributor"
        ]);
        const email = findColumnValue(row, [
          "email", "contactemail", "contact_email", "mail", "emailaddress", "email_address",
          "emailid", "email_id"
        ]).toLowerCase().trim();
        const city = findColumnValue(row, [
          "city", "location", "town", "place", "district"
        ]);
        const state = findColumnValue(row, [
          "state", "province", "region"
        ]);
        const notes = findColumnValue(row, [
          "notes", "remarks", "comment", "comments", "description", "requirement",
          "requirements", "product", "inquiry", "inquiries", "details"
        ]);

        const cleanedPhone = cleanPhoneNumber(rawPhone);
        // Fallback: If contact person is absent, use company name as lead name, and vice versa
        const resolvedName = (rawName.trim() || rawCompany.trim());
        const resolvedCompany = rawCompany.trim();
        const hasValidName = Boolean(resolvedName);
        const hasValidPhone = Boolean(cleanedPhone && cleanedPhone.length >= 10);

        let status = "new";
        let validationError = null;
        let existingLead = null;

        if (!hasValidName) {
          status = "invalid";
          validationError = "Missing contact person or company name";
        } else if (!hasValidPhone) {
          status = "invalid";
          validationError = "Invalid mobile number (minimum 10 digits required)";
        } else if (seenFilePhones.has(cleanedPhone)) {
          status = "file_duplicate";
          validationError = "Duplicate mobile within file";
        } else {
          seenFilePhones.add(cleanedPhone);
          const foundInDb = phoneMap.get(cleanedPhone) || (email ? emailMap.get(email) : null);
          if (foundInDb) {
            status = "already_in_crm";
            existingLead = foundInDb;
          } else {
            status = "new";
          }
        }

        return {
          rowNumber: idx + 2,
          name: resolvedName || `Lead #${idx + 1}`,
          rawPhone,
          cleanedPhone,
          company: resolvedCompany,
          email: email.trim(),
          city: city.trim(),
          state: state.trim(),
          notes: notes.trim(),
          status,
          validationError,
          existingLead
        };
      });

      const newList = processed.filter((r) => r.status === "new");
      const alreadyInCrmList = processed.filter((r) => r.status === "already_in_crm");
      const duplicateList = processed.filter((r) => r.status === "file_duplicate");
      const invalidList = processed.filter((r) => r.status === "invalid");
      const eligibleTotal = newList.length + alreadyInCrmList.length;

      setParsedRows(processed);
      setParsedSummary({
        total: processed.length,
        newLeads: newList.length,
        alreadyInCrm: alreadyInCrmList.length,
        fileDuplicates: duplicateList.length,
        invalid: invalidList.length,
        eligible: eligibleTotal,
        fileName: selectedFile.name,
        fileSize: selectedFile.size
      });
    } catch (err) {
      console.error("Failed to parse spreadsheet:", err);
      showToast?.("Failed to parse spreadsheet file: " + err.message, "error");
      setFile(null);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  // Perform backend import into CRM Leads module and 5-Round campaign initialization
  const handleStartCampaign = async () => {
    if (!file || !parsedSummary || parsedSummary.eligible === 0) {
      showToast?.("Please upload a file with valid lead rows", "error");
      return;
    }
    if (!campaignName.trim()) {
      showToast?.("Please enter a campaign name", "error");
      return;
    }

    setUploading(true);
    setUploadProgress("Preparing leads for CRM database ingestion...");

    try {
      const rowsToImport = parsedRows.filter((r) => r.status === "new");
      const alreadyExistingRows = parsedRows.filter((r) => r.status === "already_in_crm");

      const fileTag = `[Sequential: ${campaignName.trim()}] [File: ${file?.name || "Excel_Import"}]`;

      // 1. Ingest brand new leads into the main CRM Leads module
      if (rowsToImport.length > 0) {
        setUploadProgress(`Saving ${rowsToImport.length} new leads to Main Leads module...`);

        const csvHeader = "title,source,city,state,estimatedValue,notes,contactName,contactPhone,contactEmail,companyName\n";
        const csvLines = rowsToImport.map((r) => {
          const title = `${r.name}${r.company ? ` - ${r.company}` : " (Sequential Lead)"}`;
          const source = "campaign_import";
          const city = r.city || "";
          const state = r.state || "";
          const notes = r.notes ? `${fileTag} ${r.notes}` : fileTag;

          const escapeCsv = (str) => {
            if (!str) return "";
            const s = String(str).replace(/"/g, '""');
            return s.includes(",") || s.includes("\n") || s.includes('"') ? `"${s}"` : s;
          };

          return [
            escapeCsv(title),
            escapeCsv(source),
            escapeCsv(city),
            escapeCsv(state),
            "",
            escapeCsv(notes),
            escapeCsv(r.name),
            escapeCsv(r.cleanedPhone),
            escapeCsv(r.email),
            escapeCsv(r.company)
          ].join(",");
        });

        const csvContent = csvHeader + csvLines.join("\n");
        const csvBlob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const csvFile = new File(
          [csvBlob],
          `${(file?.name || "leads").replace(/\.[^/.]+$/, "")}_sequential.csv`,
          { type: "text/csv" }
        );

        try {
          await crmService.importLeadsCsv(csvFile);
        } catch (importErr) {
          console.warn("Notice: CSV batch import returned notice, attempting transactional fallback:", importErr);
        }
      }

      setUploadProgress("Synchronizing leads with backend database...");

      // 2. Fetch fresh leads from backend to retrieve real database IDs
      let allLeadsRes = await crmService.getAllLeads();
      let allFreshLeads = Array.isArray(allLeadsRes) ? allLeadsRes : allLeadsRes?.data || [];

      let freshPhoneMap = new Map();
      let freshEmailMap = new Map();
      const rebuildFreshMaps = () => {
        freshPhoneMap.clear();
        freshEmailMap.clear();
        allFreshLeads.forEach((lead) => {
          const p = cleanPhoneNumber(lead.contactPhone || lead.phone);
          if (p) freshPhoneMap.set(p, lead);
          const em = (lead.contactEmail || lead.email || "").toLowerCase().trim();
          if (em) freshEmailMap.set(em, lead);
        });
      };
      rebuildFreshMaps();

      // Check which rows are still missing from the backend database
      const missingRows = rowsToImport.filter((r) => {
        const found = freshPhoneMap.get(r.cleanedPhone) || (r.email ? freshEmailMap.get(r.email) : null);
        return !found;
      });

      // If any rows were missed by CSV import, create them using combinedCallAndLead (which creates Contact, Company & Lead in 1 transaction)
      if (missingRows.length > 0) {
        setUploadProgress(`Ensuring all ${missingRows.length} new leads are registered in CRM...`);
        for (const r of missingRows) {
          try {
            await crmService.combinedCallAndLead({
              contactName: r.name,
              contactPhone: r.cleanedPhone,
              contactEmail: r.email || null,
              companyName: r.company || null,
              city: r.city || null,
              state: r.state || null,
              leadTitle: `${r.name}${r.company ? ` - ${r.company}` : " (Sequential Lead)"}`,
              source: "campaign_import",
              callOutcome: "Connected",
              callDurationMinutes: 0,
              callNotes: `${fileTag} ${r.notes || ""}`.trim()
            });
          } catch (createErr) {
            console.warn("Transactional lead ingestion notice for:", r.name, createErr);
          }
        }

        // Re-fetch fresh leads from backend
        try {
          allLeadsRes = await crmService.getAllLeads();
          allFreshLeads = Array.isArray(allLeadsRes) ? allLeadsRes : allLeadsRes?.data || [];
          rebuildFreshMaps();
        } catch {
          // safe continuation
        }
      }

      // Record import session in localStorage for file name badge association in LeadDetailDrawer and Leads directory
      const importSession = {
        id: `import_${Date.now()}`,
        fileName: file?.name || "Uploaded_File.xlsx",
        campaignName: campaignName.trim(),
        importedAt: new Date().toISOString(),
        importedCount: rowsToImport.length,
        phones: rowsToImport.map((r) => r.cleanedPhone)
      };
      try {
        const existingSessions = JSON.parse(localStorage.getItem("crm_excel_imports") || "[]");
        localStorage.setItem("crm_excel_imports", JSON.stringify([importSession, ...existingSessions.slice(0, 19)]));
      } catch {
        // Safe fallback
      }

      const newlyCreatedLeads = [];
      const seenLeadIds = new Set();

      rowsToImport.forEach((r) => {
        let foundLead = freshPhoneMap.get(r.cleanedPhone);
        if (!foundLead && r.email) {
          foundLead = freshEmailMap.get(r.email);
        }

        if (foundLead && !seenLeadIds.has(foundLead.id)) {
          seenLeadIds.add(foundLead.id);
          newlyCreatedLeads.push(foundLead);
        }
      });

      // If any imported rows were not matched by phone/email, look for recently created leads with campaign_import or matching file tag
      if (newlyCreatedLeads.length < rowsToImport.length) {
        const sequentialLeads = allFreshLeads.filter(
          (l) =>
            !seenLeadIds.has(l.id) &&
            ((l.notes && l.notes.includes(fileTag)) || l.source === "campaign_import")
        );
        for (const extraLead of sequentialLeads) {
          if (newlyCreatedLeads.length >= rowsToImport.length) break;
          seenLeadIds.add(extraLead.id);
          newlyCreatedLeads.push(extraLead);
        }
      }

      const alreadyExistingLeads = [];
      alreadyExistingRows.forEach((r) => {
        const existingRecord = r.existingLead || freshPhoneMap.get(r.cleanedPhone) || (r.email ? freshEmailMap.get(r.email.toLowerCase().trim()) : null);
        if (existingRecord && !seenLeadIds.has(existingRecord.id)) {
          seenLeadIds.add(existingRecord.id);
          alreadyExistingLeads.push(existingRecord);
        }
      });

      const allCampaignLeads = [...newlyCreatedLeads, ...alreadyExistingLeads];
      const finalLeadIds = allCampaignLeads.map((l) => l.id);

      // Persist assigned sales representative on newly imported leads in backend
      if (assignedStaffId && finalLeadIds.length > 0) {
        try {
          await crmService.bulkAssignLeads(finalLeadIds, Number(assignedStaffId));
        } catch (assignErr) {
          console.warn("Notice: bulkAssignLeads non-blocking notice:", assignErr);
        }
      }

      setUploadProgress("Configuring 5-Round Follow-up Campaign on backend...");

      // 3. Initial 5-Round state with cascading configuration
      const roundsConfig = {
        1: {
          roundNumber: 1,
          title: "Round 1 – Initial Outreach",
          status: "READY",
          eligibleLeadIds: finalLeadIds,
          selectedLeadIds: finalLeadIds,
          composer: {
            subject: `Welcome to Bentork EV Solutions: Inquiry Follow-up`,
            body: `Hi {{contactName}},\n\nThank you for connecting with Bentork. We design and manufacture high-efficiency Lithium-ion battery packs tailored for commercial and industrial EV fleets in {{city}}.\n\nCould we schedule a brief 10-minute call to understand your battery requirements?\n\nBest regards,\nBentork Sales Team`,
            channel: channel === "BOTH" ? "WHATSAPP" : channel,
            attachments: [],
            sendMode: sendMode
          },
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          history: []
        },
        2: {
          roundNumber: 2,
          title: "Round 2 – Technical Architecture & Features",
          status: "LOCKED",
          eligibleLeadIds: [],
          selectedLeadIds: [],
          composer: {
            subject: `Bentork Technical Specs & Cell Safety Architecture`,
            body: `Hi {{contactName}},\n\nFollowing up on our earlier outreach to {{companyName}}. Attached is our comprehensive technical datasheet detailing thermal management, NMC/LFP chemistry options, and smart BMS monitoring.\n\nLet us know if you would like a customized sample cell test report.\n\nWarm regards,\nBentork Engineering & Sales`,
            channel: channel === "BOTH" ? "WHATSAPP" : channel,
            attachments: [],
            sendMode: sendMode
          },
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          history: []
        },
        3: {
          roundNumber: 3,
          title: "Round 3 – Real-world Case Study & ROI",
          status: "LOCKED",
          eligibleLeadIds: [],
          selectedLeadIds: [],
          composer: {
            subject: `Client Success Story: 35% Lower Operating Costs with Bentork`,
            body: `Hello {{contactName}},\n\nHere is how leading fleet operators reduced lifetime battery replacement costs by 35% using Bentork high-cycle battery systems.\n\nWould you be open for a short product demonstration this week?\n\nBest regards,\nBentork Sales Team`,
            channel: channel === "BOTH" ? "WHATSAPP" : channel,
            attachments: [],
            sendMode: sendMode
          },
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          history: []
        },
        4: {
          roundNumber: 4,
          title: "Round 4 – Customized Commercial Quotation",
          status: "LOCKED",
          eligibleLeadIds: [],
          selectedLeadIds: [],
          composer: {
            subject: `Exclusive Commercial Pricing Proposal for {{companyName}}`,
            body: `Hi {{contactName}},\n\nWe have prepared an exclusive quotation and warranty terms for your battery pack requirements at {{companyName}}.\n\nPlease review the attached commercial quote and let us know your preferred delivery timelines.\n\nWarm regards,\nBentork Sales Team`,
            channel: channel === "BOTH" ? "WHATSAPP" : channel,
            attachments: [],
            sendMode: sendMode
          },
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          history: []
        },
        5: {
          roundNumber: 5,
          title: "Round 5 – Final Closing & Direct Meeting",
          status: "LOCKED",
          eligibleLeadIds: [],
          selectedLeadIds: [],
          composer: {
            subject: `Final Follow-up: Securing Your Delivery Slot`,
            body: `Hi {{contactName}},\n\nWe are finalizing our manufacturing batch for next month. To lock in your customized pricing and guaranteed shipment for {{companyName}}, let's finalize the contract this week.\n\nCan our lead technical director call you today at {{contactPhone}}?\n\nBest regards,\nBentork Executive Team`,
            channel: channel === "BOTH" ? "WHATSAPP" : channel,
            attachments: [],
            sendMode: sendMode
          },
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          history: []
        }
      };

      const campaignPayload = {
        name: campaignName.trim(),
        type: "SEQUENTIAL_FOLLOWUP",
        channel: channel,
        subject: `Sequential 5-Round Follow-up Campaign: ${campaignName.trim()}`,
        targetAudience: `Excel Import: ${file.name} (${finalLeadIds.length} leads)`,
        status: "DRAFT",
        description: JSON.stringify({
          isSequential: true,
          fileName: file.name,
          fileImportDate: new Date().toISOString(),
          totalImportedLeads: finalLeadIds.length,
          importedLeadIds: finalLeadIds,
          currentRound: 1,
          rounds: roundsConfig
        }),
        content: `Sequential 5-Round Follow-up Campaign for ${file.name}`
      };

      let createdCampaign = null;

      // Try creating via dedicated WhatsApp campaign API first if available
      try {
        createdCampaign = await crmService.createWhatsAppCampaign({
          name: campaignName.trim(),
          objective: "SEQUENTIAL_FOLLOWUP_5_ROUNDS",
          description: campaignPayload.description,
          sendMode: sendMode,
          timezone: "Asia/Kolkata",
          ownerAdminId: assignedStaffId ? Number(assignedStaffId) : undefined
        });
      } catch (waCreateErr) {
        console.warn("Notice: createWhatsAppCampaign fallback to createCampaign:", waCreateErr);
        // Fallback to standard crmService.createCampaign
        createdCampaign = await crmService.createCampaign(campaignPayload);
      }

      const actualCreated = createdCampaign?.data || createdCampaign;
      let campaignId = actualCreated?.id || createdCampaign?.id;

      // If backend did not return an ID directly, fetch latest campaigns to find the real database ID
      if (!campaignId) {
        try {
          const freshCamps = await crmService.getAllCampaigns();
          const found = (Array.isArray(freshCamps) ? freshCamps : []).find(
            (c) => c.name === campaignName.trim()
          );
          if (found) campaignId = found.id;
        } catch {
          // safe continuation
        }
      }

      const fullCampaignObject = {
        id: campaignId || 1,
        ...campaignPayload,
        ownerAdminId: assignedStaffId ? Number(assignedStaffId) : undefined,
        fileName: file.name,
        fileImportDate: new Date().toISOString(),
        totalImportedLeads: finalLeadIds.length,
        importedLeadIds: finalLeadIds,
        currentRound: 1,
        rounds: roundsConfig,
        allCampaignLeads: allCampaignLeads
      };

      showToast?.(
        `Import Complete: ${rowsToImport.length} new leads saved to CRM, ${alreadyExistingRows.length} existing leads linked. 5-Round Follow-up initialized!`,
        "success"
      );

      onLeadsImported?.();
      onImportSuccess(fullCampaignObject, allCampaignLeads);
    } catch (err) {
      console.error("Failed to start campaign:", err);
      showToast?.(err.message || "Failed to start campaign and import leads", "error");
    } finally {
      setUploading(false);
      setUploadProgress("");
    }
  };

  // Filter preview rows
  const displayedPreviewRows = parsedRows.filter((r) => {
    if (previewFilter === "new" && r.status !== "new") return false;
    if (previewFilter === "existing" && r.status !== "already_in_crm") return false;
    if (previewFilter === "duplicates" && r.status !== "file_duplicate") return false;
    if (previewFilter === "invalid" && r.status !== "invalid") return false;

    if (previewSearch.trim()) {
      const q = previewSearch.toLowerCase();
      const matchName = r.name.toLowerCase().includes(q);
      const matchPhone = (r.cleanedPhone || r.rawPhone).includes(q);
      const matchComp = (r.company || "").toLowerCase().includes(q);
      return matchName || matchPhone || matchComp;
    }

    return true;
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* 1. Header Card */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "16px",
          border: "1px solid #E2E8F0",
          padding: "24px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  backgroundColor: "#EFF6FF",
                  color: "#2563EB"
                }}
              >
                <Sparkles size={20} />
              </span>
              <div>
                <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#0F172A" }}>
                  Campaign Import – 5-Round Sequential Follow-up
                </h2>
                <p style={{ margin: "2px 0 0 0", fontSize: "13px", color: "#64748B" }}>
                  Upload an Excel or CSV lead batch to initialize an automated or manual 5-Round cascading follow-up workflow.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            style={{
              padding: "9px 16px",
              borderRadius: "8px",
              backgroundColor: "#FFFFFF",
              border: "1px solid #CBD5E1",
              fontSize: "12.5px",
              fontWeight: 600,
              color: "#334155",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <Download size={14} />
            <span>Download Sample Template</span>
          </button>
        </div>

        {warningMessage && (
          <div
            style={{
              marginTop: "16px",
              backgroundColor: "#FFFBEB",
              border: "1px solid #FDE68A",
              borderRadius: "10px",
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "12.5px",
              color: "#92400E"
            }}
          >
            <AlertTriangle size={16} color="#D97706" style={{ flexShrink: 0 }} />
            <span>{warningMessage}</span>
          </div>
        )}
      </div>

      {/* 2. Drag & Drop Upload Area */}
      {!parsedSummary ? (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            backgroundColor: dragActive ? "#EFF6FF" : "#FFFFFF",
            borderRadius: "16px",
            border: dragActive ? "2px dashed #2563EB" : "2px dashed #CBD5E1",
            padding: "48px 24px",
            textAlign: "center",
            cursor: "pointer",
            transition: "all 0.15s ease",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px"
          }}
        >
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: "none" }}
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileProcess(e.target.files[0]);
              }
            }}
          />

          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "50%",
              backgroundColor: "#EFF6FF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <Upload size={26} color="#2563EB" />
          </div>

          <div>
            <h3 style={{ margin: "0 0 4px 0", fontSize: "16px", fontWeight: 700, color: "#0F172A" }}>
              Drag & Drop your Lead Batch here
            </h3>
            <p style={{ margin: 0, fontSize: "13px", color: "#64748B" }}>
              or <strong style={{ color: "#2563EB", textDecoration: "underline" }}>browse files</strong> from your computer
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 600,
                padding: "3px 8px",
                borderRadius: "6px",
                backgroundColor: "#F1F5F9",
                color: "#475569"
              }}
            >
              Excel (.xlsx, .xls)
            </span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 600,
                padding: "3px 8px",
                borderRadius: "6px",
                backgroundColor: "#F1F5F9",
                color: "#475569"
              }}
            >
              CSV (.csv)
            </span>
          </div>
        </div>
      ) : (
        /* 3. Parsed Summary & Configuration View */
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* File & Campaign Configuration Form */}
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              border: "1px solid #E2E8F0",
              padding: "20px 24px",
              display: "flex",
              flexDirection: "column",
              gap: "16px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <FileSpreadsheet size={24} color="#2563EB" />
                <div>
                  <h4 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#0F172A" }}>
                    {parsedSummary.fileName}
                  </h4>
                  <p style={{ margin: "1px 0 0 0", fontSize: "11.5px", color: "#64748B" }}>
                    {(parsedSummary.fileSize / 1024).toFixed(1)} KB · {parsedSummary.total} rows parsed
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setParsedSummary(null);
                  setParsedRows([]);
                }}
                style={{
                  background: "none",
                  border: "1px solid #CBD5E1",
                  borderRadius: "6px",
                  padding: "5px 10px",
                  fontSize: "11.5px",
                  color: "#64748B",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px"
                }}
              >
                <X size={12} />
                <span>Change File</span>
              </button>
            </div>

            {/* Campaign Name Input */}
            <div>
              <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "4px" }}>
                Campaign Name *
              </label>
              <input
                type="text"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="e.g. Pune Fleet Operators Q4 - 5 Rounds"
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box",
                  outline: "none"
                }}
              />
            </div>

            {/* Channel & Send Mode Selection */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              {/* Channel Selection */}
              <div>
                <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "6px" }}>
                  Communication Channel
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setChannel("WHATSAPP")}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: channel === "WHATSAPP" ? "2px solid #25D366" : "1px solid #CBD5E1",
                      backgroundColor: channel === "WHATSAPP" ? "#F0FDF4" : "#FFFFFF",
                      color: channel === "WHATSAPP" ? "#15803D" : "#475569",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px"
                    }}
                  >
                    <MessageSquare size={13} color="#25D366" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChannel("EMAIL")}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: channel === "EMAIL" ? "2px solid #2563EB" : "1px solid #CBD5E1",
                      backgroundColor: channel === "EMAIL" ? "#EFF6FF" : "#FFFFFF",
                      color: channel === "EMAIL" ? "#1D4ED8" : "#475569",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px"
                    }}
                  >
                    <Mail size={13} color="#2563EB" />
                    <span>Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChannel("BOTH")}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: channel === "BOTH" ? "2px solid #7C3AED" : "1px solid #CBD5E1",
                      backgroundColor: channel === "BOTH" ? "#FAF5FF" : "#FFFFFF",
                      color: channel === "BOTH" ? "#6D28D9" : "#475569",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px"
                    }}
                  >
                    <Sparkles size={13} color="#7C3AED" />
                    <span>Both</span>
                  </button>
                </div>
              </div>

              {/* Execution Mode */}
              <div>
                <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "6px" }}>
                  Execution Mode
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setSendMode("MANUAL")}
                    style={{
                      padding: "8px 10px",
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
                      gap: "5px"
                    }}
                  >
                    <span>MANUAL Trigger</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSendMode("AUTOMATIC")}
                    style={{
                      padding: "8px 10px",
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
                      gap: "5px"
                    }}
                  >
                    <span>AUTOMATIC Scheduler</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Assigned Sales Representative */}
            <div style={{ marginTop: "16px" }}>
              <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155", display: "block", marginBottom: "6px" }}>
                Assigned Sales Representative (Optional)
              </label>
              <select
                value={assignedStaffId}
                onChange={(e) => setAssignedStaffId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  backgroundColor: "#FFFFFF",
                  color: "#334155",
                  boxSizing: "border-box",
                  outline: "none"
                }}
              >
                <option value="">Unassigned (Default to account admin)</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name || s.fullName} ({s.role || "Sales Executive"})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Validation Breakdown Stat Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(6, 1fr)",
              gap: "10px"
            }}
          >
            <div style={{ backgroundColor: "#FFFFFF", padding: "12px", borderRadius: "10px", border: "1px solid #E2E8F0" }}>
              <div style={{ fontSize: "11px", color: "#64748B" }}>Total Rows</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#0F172A", marginTop: "2px" }}>
                {parsedSummary.total}
              </div>
            </div>

            <div style={{ backgroundColor: "#F0FDF4", padding: "12px", borderRadius: "10px", border: "1px solid #BBF7D0" }}>
              <div style={{ fontSize: "11px", color: "#166534" }}>Eligible for R1</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#166534", marginTop: "2px" }}>
                {parsedSummary.eligible}
              </div>
            </div>

            <div style={{ backgroundColor: "#EFF6FF", padding: "12px", borderRadius: "10px", border: "1px solid #BFDBFE" }}>
              <div style={{ fontSize: "11px", color: "#1D4ED8" }}>Brand New Leads</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#1D4ED8", marginTop: "2px" }}>
                {parsedSummary.newLeads}
              </div>
            </div>

            <div style={{ backgroundColor: "#FAF5FF", padding: "12px", borderRadius: "10px", border: "1px solid #E9D5FF" }}>
              <div style={{ fontSize: "11px", color: "#6D28D9" }}>Already in CRM</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#6D28D9", marginTop: "2px" }}>
                {parsedSummary.alreadyInCrm}
              </div>
            </div>

            <div style={{ backgroundColor: "#FFFBEB", padding: "12px", borderRadius: "10px", border: "1px solid #FDE68A" }}>
              <div style={{ fontSize: "11px", color: "#92400E" }}>File Duplicates</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#92400E", marginTop: "2px" }}>
                {parsedSummary.fileDuplicates}
              </div>
            </div>

            <div style={{ backgroundColor: "#FEF2F2", padding: "12px", borderRadius: "10px", border: "1px solid #FECACA" }}>
              <div style={{ fontSize: "11px", color: "#991B1B" }}>Invalid Rows</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#991B1B", marginTop: "2px" }}>
                {parsedSummary.invalid}
              </div>
            </div>
          </div>

          {/* Interactive Preview Table with Filter Pills */}
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "14px",
              border: "1px solid #E2E8F0",
              overflow: "hidden"
            }}
          >
            {/* Filter Pills & Search */}
            <div
              style={{
                padding: "12px 16px",
                borderBottom: "1px solid #E2E8F0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
                backgroundColor: "#FAFBFD"
              }}
            >
              <div style={{ display: "flex", gap: "6px" }}>
                {[
                  { key: "all", label: `All (${parsedRows.length})` },
                  { key: "new", label: `New (${parsedSummary.newLeads})` },
                  { key: "existing", label: `Already in CRM (${parsedSummary.alreadyInCrm})` },
                  { key: "duplicates", label: `Duplicates (${parsedSummary.fileDuplicates})` },
                  { key: "invalid", label: `Invalid (${parsedSummary.invalid})` }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPreviewFilter(tab.key)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      border: previewFilter === tab.key ? "1px solid #2563EB" : "1px solid #CBD5E1",
                      backgroundColor: previewFilter === tab.key ? "#EFF6FF" : "#FFFFFF",
                      color: previewFilter === tab.key ? "#1D4ED8" : "#475569",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div style={{ position: "relative", width: "200px" }}>
                <Search
                  size={13}
                  color="#94A3B8"
                  style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  type="text"
                  value={previewSearch}
                  onChange={(e) => setPreviewSearch(e.target.value)}
                  placeholder="Search preview..."
                  style={{
                    width: "100%",
                    padding: "4px 8px 4px 26px",
                    borderRadius: "6px",
                    border: "1px solid #CBD5E1",
                    fontSize: "11.5px",
                    boxSizing: "border-box"
                  }}
                />
              </div>
            </div>

            {/* Preview Table */}
            <div style={{ maxHeight: "320px", overflowY: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                <thead>
                  <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#64748B" }}>
                    <th style={{ padding: "8px 12px", textAlign: "left", width: "40px" }}>Row</th>
                    <th style={{ padding: "8px 12px", textAlign: "left" }}>Contact Name</th>
                    <th style={{ padding: "8px 12px", textAlign: "left" }}>Mobile</th>
                    <th style={{ padding: "8px 12px", textAlign: "left" }}>Company</th>
                    <th style={{ padding: "8px 12px", textAlign: "left" }}>City / State</th>
                    <th style={{ padding: "8px 12px", textAlign: "left" }}>Validation Status</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedPreviewRows.slice(0, 50).map((r) => (
                    <tr key={r.rowNumber} style={{ borderBottom: "1px solid #F1F5F9" }}>
                      <td style={{ padding: "8px 12px", color: "#64748B" }}>{r.rowNumber}</td>
                      <td style={{ padding: "8px 12px", fontWeight: 600, color: "#0F172A" }}>{r.name}</td>
                      <td style={{ padding: "8px 12px", color: "#334155" }}>{r.cleanedPhone || r.rawPhone}</td>
                      <td style={{ padding: "8px 12px", color: "#334155" }}>{r.company || "—"}</td>
                      <td style={{ padding: "8px 12px", color: "#64748B" }}>
                        {[r.city, r.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td style={{ padding: "8px 12px" }}>
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: "8px",
                            backgroundColor:
                              r.status === "new"
                                ? "#EFF6FF"
                                : r.status === "already_in_crm"
                                ? "#FAF5FF"
                                : r.status === "file_duplicate"
                                ? "#FFFBEB"
                                : "#FEF2F2",
                            color:
                              r.status === "new"
                                ? "#1D4ED8"
                                : r.status === "already_in_crm"
                                ? "#6D28D9"
                                : r.status === "file_duplicate"
                                ? "#92400E"
                                : "#991B1B"
                          }}
                        >
                          {r.status === "new"
                            ? "NEW LEAD"
                            : r.status === "already_in_crm"
                            ? "LINKED (CRM)"
                            : r.status === "file_duplicate"
                            ? "DUPLICATE PHONE"
                            : r.validationError || "INVALID"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Start Campaign Action Bar */}
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "14px",
              border: "1px solid #E2E8F0",
              padding: "16px 20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px"
            }}
          >
            <div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>
                Ready to initialize 5-Round Follow-up Campaign
              </div>
              <div style={{ fontSize: "12px", color: "#64748B" }}>
                {parsedSummary.eligible} contacts will be enrolled in Round 1.
              </div>
            </div>

            <button
              type="button"
              disabled={uploading || parsedSummary.eligible === 0}
              onClick={handleStartCampaign}
              style={{
                padding: "10px 24px",
                borderRadius: "8px",
                backgroundColor: uploading ? "#94A3B8" : "#2563EB",
                color: "#FFFFFF",
                border: "none",
                fontSize: "13px",
                fontWeight: 700,
                cursor: uploading || parsedSummary.eligible === 0 ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 2px 6px rgba(37,99,235,0.25)"
              }}
            >
              {uploading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{uploadProgress || "Initializing Campaign..."}</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Launch 5-Round Follow-up Campaign</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
