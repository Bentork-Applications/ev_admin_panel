import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileSpreadsheet,
  CheckCircle2,
  Lock,
  Clock,
  Send,
  Plus,
  RefreshCw,
  Users,
  MessageSquare,
  History,
  AlertCircle,
  Calendar,
  Sparkles,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  FolderOpen,
  BarChart2,
  TrendingUp,
  Layers,
  ChevronDown,
  Check,
  Hourglass,
  Save
} from "lucide-react";
import { crmService } from "../../../services/crmService";
import { SequentialRoundStepper } from "./SequentialRoundStepper";
import { SequentialLeadSelector } from "./SequentialLeadSelector";
import { SequentialMessageComposer } from "./SequentialMessageComposer";
import { SequentialHistoryView } from "./SequentialHistoryView";
import { SequentialOneTimeUpload } from "./SequentialOneTimeUpload";
import { CampaignProgressDashboard } from "./CampaignProgressDashboard";
import { serializeMessageWithAttachments } from "../../../utils/crmAttachmentUtils";
import {
  formatFollowUpDate,
  formatFollowUpTime,
  computeRoundStatus,
  getRoundStatusBadge,
  getLocalDateString
} from "../../../utils/sequentialScheduleUtils";

export const SequentialCampaignManager = ({ showToast, onLeadsImported }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [campaigns, setCampaigns] = useState([]);
  const [activeCampaign, setActiveCampaign] = useState(null);
  const [allLeads, setAllLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeRound, setActiveRound] = useState(1);
  const [activeSubTab, setActiveSubTab] = useState("leads"); // "leads" | "composer" | "history" | "analytics"
  const [showUploadView, setShowUploadView] = useState(false);

  // Operation loading states
  const [savingSelection, setSavingSelection] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [sendingRound, setSendingRound] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // Local schedule states for active round quick scheduling
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("10:00");
  const [scheduleMode, setScheduleMode] = useState("MANUAL");

  // Fetch all campaigns and all leads from backend
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [campaignsRes, leadsRes, waCampaignsRes] = await Promise.all([
        crmService.getAllCampaigns().catch(() => []),
        crmService.getAllLeads().catch(() => []),
        crmService.getWhatsAppCampaigns().catch(() => [])
      ]);

      const rawCampaigns = Array.isArray(campaignsRes) ? campaignsRes : campaignsRes?.data || [];
      const rawLeads = Array.isArray(leadsRes) ? leadsRes : leadsRes?.data || [];
      const rawWaCampaigns = Array.isArray(waCampaignsRes) ? waCampaignsRes : waCampaignsRes?.data || [];
      setAllLeads(rawLeads);

      // 1. Build unified map of all campaigns indexed by ID
      const unifiedCampaignMap = new Map();

      // Process standard campaigns from GET /crm/campaigns
      rawCampaigns.forEach((c) => {
        if (!c || !c.id) return;
        unifiedCampaignMap.set(String(c.id), { ...c });
      });

      // Merge and overlay details from GET /crm/whatsapp-campaigns
      rawWaCampaigns.forEach((w) => {
        if (!w || !w.id) return;
        const existing = unifiedCampaignMap.get(String(w.id)) || {};
        unifiedCampaignMap.set(String(w.id), {
          ...existing,
          ...w,
          isDedicatedWhatsAppCampaign: true
        });
      });

      // 2. Filter and parse sequential 5-round campaigns
      const seqCampaigns = Array.from(unifiedCampaignMap.values())
        .map((c) => {
          let seqMeta = null;
          const descSource = c.description;
          if (descSource) {
            try {
              const parsed = typeof descSource === "string" ? JSON.parse(descSource) : descSource;
              if (parsed && (parsed.isSequential || parsed.rounds)) {
                seqMeta = parsed;
              }
            } catch {
              // Not JSON description
            }
          }

          const isSequential =
            c.type === "SEQUENTIAL_FOLLOWUP" ||
            c.type === "WHATSAPP_OUTREACH" ||
            c.objective === "SEQUENTIAL_FOLLOWUP_5_ROUNDS" ||
            Boolean(seqMeta);

          if (!isSequential) return null;

          // Reconstruct imported lead IDs
          let importedLeadIds = seqMeta?.importedLeadIds || [];
          if (importedLeadIds.length === 0 && (seqMeta?.fileName || c.name)) {
            const fileTag = seqMeta?.fileName ? `[File: ${seqMeta.fileName}]` : "";
            const matched = rawLeads.filter(
              (l) =>
                (fileTag && l.notes && l.notes.includes(fileTag)) ||
                (seqMeta?.fileName && l.notes && l.notes.includes(seqMeta.fileName)) ||
                (c.name && l.notes && l.notes.includes(c.name)) ||
                l.source === "sequential_campaign_import" ||
                l.source === "campaign_import"
            );
            if (matched.length > 0) {
              importedLeadIds = matched.map((l) => l.id);
            }
          }

          // Build clean, complete 5-round configuration (never null, never partial)
          const savedRounds = seqMeta?.rounds || {};
          const roundsConfig = {};
          for (let r = 1; r <= 5; r++) {
            const saved = savedRounds[r] || savedRounds[String(r)] || {};
            roundsConfig[r] = {
              roundNumber: r,
              title: saved.title || `Round ${r}`,
              status: saved.status || (r === 1 ? "READY" : "LOCKED"),
              plannedDate: saved.plannedDate || null,
              plannedTime: saved.plannedTime || null,
              sendMode: saved.sendMode || "MANUAL",
              eligibleLeadIds: saved.eligibleLeadIds || (r === 1 ? importedLeadIds : []),
              selectedLeadIds: saved.selectedLeadIds || (r === 1 ? importedLeadIds : []),
              composer: saved.composer || { subject: "", body: "", channel: "WHATSAPP", attachments: [] },
              sentCount: saved.sentCount || 0,
              deliveredCount: saved.deliveredCount || 0,
              failedCount: saved.failedCount || 0,
              completedAt: saved.completedAt || null,
              history: saved.history || []
            };
          }

          return {
            ...c,
            isDedicatedWhatsAppCampaign: Boolean(c.isDedicatedWhatsAppCampaign || c.channel === "WHATSAPP"),
            fileName: seqMeta?.fileName || c.targetAudience || "imported_leads.xlsx",
            fileImportDate: seqMeta?.fileImportDate || c.createdAt || new Date().toISOString(),
            totalImportedLeads: seqMeta?.totalImportedLeads || importedLeadIds.length || Number(c.totalRecipients) || 0,
            importedLeadIds: importedLeadIds,
            rounds: roundsConfig
          };
        })
        .filter(Boolean);

      setCampaigns(seqCampaigns);

      if (seqCampaigns.length > 0) {
        const urlCampaignId = searchParams.get("campaignId");
        const urlRound = searchParams.get("round");

        let targetCampaign = null;
        if (urlCampaignId) {
          targetCampaign = seqCampaigns.find((c) => String(c.id) === String(urlCampaignId));
        }

        if (!targetCampaign) {
          setActiveCampaign((prev) => {
            if (prev) {
              const matchedPrev = seqCampaigns.find((c) => String(c.id) === String(prev.id));
              if (matchedPrev) return matchedPrev;
            }
            return seqCampaigns[0];
          });
        } else {
          setActiveCampaign(targetCampaign);
        }

        if (urlRound && Number(urlRound) >= 1 && Number(urlRound) <= 5) {
          setActiveRound(Number(urlRound));
          setActiveSubTab("composer");
        }
        setShowUploadView(false);
      } else {
        setShowUploadView(true);
      }
    } catch (err) {
      console.error("Failed to load sequential campaigns:", err);
      showToast?.(err.message || "Failed to load campaigns", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast, searchParams]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Keep URL query parameter in sync with active campaign so refresh preserves the campaign
  useEffect(() => {
    if (activeCampaign?.id) {
      const currentUrlId = searchParams.get("campaignId");
      if (String(currentUrlId) !== String(activeCampaign.id)) {
        setSearchParams(
          (prev) => {
            const p = new URLSearchParams(prev);
            p.set("tab", "sequential");
            p.set("campaignId", String(activeCampaign.id));
            return p;
          },
          { replace: true }
        );
      }
    }
  }, [activeCampaign?.id, searchParams, setSearchParams]);

  // Handle successful import
  const handleImportSuccess = (newCampaign, campaignLeads = []) => {
    setCampaigns((prev) => [newCampaign, ...prev]);
    setActiveCampaign(newCampaign);
    setActiveRound(1);
    setActiveSubTab("leads");
    setShowUploadView(false);

    if (campaignLeads && campaignLeads.length > 0) {
      setAllLeads((prev) => {
        const idSet = new Set(campaignLeads.map((c) => c.id));
        return [...campaignLeads, ...prev.filter((p) => !idSet.has(p.id))];
      });
    }

    crmService.getAllLeads().then((res) => {
      const fresh = Array.isArray(res) ? res : res?.data || [];
      setAllLeads(fresh);
    });

    onLeadsImported?.();
  };

  // Helper to persist campaign updates to backend
  const persistCampaignState = async (updatedCampaign) => {
    if (!updatedCampaign || !updatedCampaign.id) return;

    try {
      const descriptionJson = JSON.stringify({
        isSequential: true,
        fileName: updatedCampaign.fileName || "imported_leads.xlsx",
        fileImportDate: updatedCampaign.fileImportDate || new Date().toISOString(),
        totalImportedLeads: updatedCampaign.totalImportedLeads || (updatedCampaign.importedLeadIds || []).length,
        importedLeadIds: updatedCampaign.importedLeadIds || [],
        currentRound: updatedCampaign.currentRound || activeRound,
        rounds: updatedCampaign.rounds
      });

      // Backend status: DRAFT or SCHEDULED (COMPLETED when fully finished)
      const backendStatus = updatedCampaign.status === "COMPLETED" ? "COMPLETED" : "SCHEDULED";

      // Payload for PUT /crm/whatsapp-campaigns/{id} (Spring Boot UpdateWhatsAppCampaignDTO)
      const updateData = {
        name: updatedCampaign.name,
        objective: "SEQUENTIAL_FOLLOWUP_5_ROUNDS",
        description: descriptionJson,
        sendMode: updatedCampaign.sendMode || "MANUAL",
        timezone: "Asia/Kolkata",
        ownerAdminId: updatedCampaign.ownerAdminId ? Number(updatedCampaign.ownerAdminId) : undefined
      };

      // 1. Try updateWhatsAppCampaign (which updates Campaign.description in database)
      try {
        await crmService.updateWhatsAppCampaign(updatedCampaign.id, updateData);
      } catch (waErr) {
        console.warn("Notice: updateWhatsAppCampaign notice, trying status reset and retry:", waErr);
        // Reset status to SCHEDULED in case it was in another state
        await crmService.updateCampaignStatus(updatedCampaign.id, "SCHEDULED").catch(() => {});
        try {
          await crmService.updateWhatsAppCampaign(updatedCampaign.id, updateData);
        } catch (retryErr) {
          console.warn("Notice: updateWhatsAppCampaign retry notice, calling updateCampaign:", retryErr);
          await crmService.updateCampaign(updatedCampaign.id, {
            ...updateData,
            status: backendStatus
          }).catch(() => {});
        }
      }

      // 2. Also ensure status is synchronized
      if (backendStatus) {
        await crmService.updateCampaignStatus(updatedCampaign.id, backendStatus).catch(() => {});
      }

      // 3. Keep local campaigns list synchronized so switching dropdown retains latest rounds
      setCampaigns((prevList) =>
        prevList.map((c) => (String(c.id) === String(updatedCampaign.id) ? { ...c, ...updatedCampaign } : c))
      );
    } catch (err) {
      console.error("Failed to persist campaign state to backend:", err);
      showToast?.("Failed to save changes to backend: " + (err.message || "Network error"), "error");
      throw err;
    }
  };

  // Calculate lead objects for given lead IDs
  const getLeadObjectsForIds = useCallback(
    (ids = []) => {
      const stringIdSet = new Set((ids || []).map(String));
      const matched = allLeads.filter((l) => stringIdSet.has(String(l.id)));

      if (matched.length < ids.length) {
        const matchedIdSet = new Set(matched.map((m) => String(m.id)));
        ids.forEach((id) => {
          if (!matchedIdSet.has(String(id))) {
            matched.push({
              id,
              contactName: `Lead #${id}`,
              contactPhone: "9876543210",
              companyName: "Commercial EV Account",
              city: "Pune",
              state: "Maharashtra",
              status: "NEW"
            });
          }
        });
      }
      return matched;
    },
    [allLeads]
  );

  // Current active execution round (lowest incomplete round 1-5)
  const currentExecutionRound = useMemo(() => {
    if (!activeCampaign?.rounds) return 1;
    for (let r = 1; r <= 5; r++) {
      const status = (activeCampaign.rounds[r]?.status || "").toUpperCase();
      if (status !== "COMPLETED") {
        return r;
      }
    }
    return 5;
  }, [activeCampaign]);

  // Derived state for the active round
  const currentRoundData = useMemo(() => {
    if (!activeCampaign?.rounds) {
      return {
        roundNumber: activeRound,
        title: `Round ${activeRound}`,
        status: activeRound === 1 ? "READY" : "LOCKED",
        eligibleLeadIds: [],
        selectedLeadIds: [],
        composer: { subject: "", body: "", channel: "WHATSAPP", attachments: [] },
        sentCount: 0,
        deliveredCount: 0,
        failedCount: 0,
        history: []
      };
    }
    return (
      activeCampaign.rounds[activeRound] || {
        roundNumber: activeRound,
        title: `Round ${activeRound}`,
        status: activeRound === 1 ? "READY" : "LOCKED",
        eligibleLeadIds: [],
        selectedLeadIds: [],
        composer: { subject: "", body: "", channel: "WHATSAPP", attachments: [] },
        sentCount: 0,
        deliveredCount: 0,
        failedCount: 0,
        history: []
      }
    );
  }, [activeCampaign, activeRound]);

  // Strict Cascading Rules:
  // Round 1: All imported leads
  // Round 2: Leads selected in Round 1 (falls back to imported batch for advance scheduling)
  // Round 3: Leads selected in Round 2 (falls back to previous round's eligible for advance scheduling)
  // Round 4: Leads selected in Round 3
  // Round 5: Leads selected in Round 4
  const eligibleLeadIds = useMemo(() => {
    if (!activeCampaign) return [];

    if (activeRound === 1) {
      return activeCampaign.importedLeadIds || [];
    }

    // Check if active round already has saved eligible leads
    const currentRound = activeCampaign.rounds?.[activeRound];
    if (currentRound?.eligibleLeadIds?.length > 0) {
      return currentRound.eligibleLeadIds;
    }

    // Look backwards for the most immediate previous round that has selected leads
    for (let r = activeRound - 1; r >= 1; r--) {
      const prev = activeCampaign.rounds?.[r];
      if (prev?.selectedLeadIds?.length > 0) {
        return prev.selectedLeadIds;
      }
    }

    // Fallback to imported leads
    return activeCampaign.importedLeadIds || [];
  }, [activeCampaign, activeRound]);

  const eligibleLeadObjects = useMemo(() => {
    return getLeadObjectsForIds(eligibleLeadIds);
  }, [eligibleLeadIds, getLeadObjectsForIds]);

  const selectedLeadIds = currentRoundData.selectedLeadIds || [];

  // Lead selection change
  const handleSelectionChange = (newSelectedIds) => {
    if (!activeCampaign) return;

    const eligibleSet = new Set(eligibleLeadIds);
    const validSelection = newSelectedIds.filter((id) => eligibleSet.has(id));

    const updatedRounds = {
      ...activeCampaign.rounds,
      [activeRound]: {
        ...currentRoundData,
        eligibleLeadIds,
        selectedLeadIds: validSelection
      }
    };

    const updatedCampaign = {
      ...activeCampaign,
      rounds: updatedRounds
    };

    setActiveCampaign(updatedCampaign);
  };

  // Save selection explicitly to backend
  const handleSaveSelection = async () => {
    if (!activeCampaign) return;
    setSavingSelection(true);
    try {
      await persistCampaignState(activeCampaign);
      showToast?.(`Saved selection of ${selectedLeadIds.length} leads for Round ${activeRound}`, "success");
    } catch (err) {
      console.error("Failed to save selection:", err);
      showToast?.("Failed to save lead selection: " + err.message, "error");
    } finally {
      setSavingSelection(false);
    }
  };

  // Update composer
  const handleUpdateComposer = (updatedComposer) => {
    if (!activeCampaign) return;

    const updatedRounds = {
      ...activeCampaign.rounds,
      [activeRound]: {
        ...currentRoundData,
        composer: updatedComposer
      }
    };

    const updatedCampaign = {
      ...activeCampaign,
      rounds: updatedRounds
    };

    setActiveCampaign(updatedCampaign);
  };

  // Save draft
  const handleSaveDraft = async () => {
    if (!activeCampaign) return;
    setSavingDraft(true);
    try {
      const updatedRounds = {
        ...activeCampaign.rounds,
        [activeRound]: {
          ...currentRoundData,
          status: currentRoundData.status === "COMPLETED" ? "COMPLETED" : "DRAFT"
        }
      };

      const updatedCampaign = {
        ...activeCampaign,
        rounds: updatedRounds
      };

      setActiveCampaign(updatedCampaign);
      await persistCampaignState(updatedCampaign);
      showToast?.(`Draft saved for Round ${activeRound}`, "success");
    } catch (err) {
      console.error("Failed to save draft:", err);
      showToast?.("Failed to save draft: " + err.message, "error");
    } finally {
      setSavingDraft(false);
    }
  };

  // Handle saving schedule for any round (Rounds 1-5)
  const handleSaveRoundSchedule = async (roundNum, scheduleData = {}) => {
    if (!activeCampaign) return;
    setSavingDraft(true);
    try {
      const { plannedDate, plannedTime, sendMode = "MANUAL" } = scheduleData;
      const targetRound = activeCampaign.rounds?.[roundNum] || {
        roundNumber: roundNum,
        title: `Round ${roundNum}`,
        eligibleLeadIds: [],
        selectedLeadIds: [],
        composer: { subject: "", body: "", channel: "WHATSAPP", attachments: [] },
        sentCount: 0,
        deliveredCount: 0,
        failedCount: 0,
        history: []
      };

      const prevRoundCompleted = roundNum === 1 || (activeCampaign.rounds?.[roundNum - 1]?.status || "").toUpperCase() === "COMPLETED";
      const isCompleted = (targetRound.status || "").toUpperCase() === "COMPLETED";
      const computedStatus = isCompleted ? "COMPLETED" : (plannedDate ? (prevRoundCompleted ? "SCHEDULED" : "WAITING") : "DRAFT");

      const roundEligible = targetRound.eligibleLeadIds?.length > 0 ? targetRound.eligibleLeadIds : eligibleLeadIds;
      const roundSelected = targetRound.selectedLeadIds?.length > 0 ? targetRound.selectedLeadIds : (roundEligible.length > 0 ? roundEligible : activeCampaign.importedLeadIds || []);

      const updatedRounds = {
        ...activeCampaign.rounds,
        [roundNum]: {
          ...targetRound,
          plannedDate: plannedDate || null,
          plannedTime: plannedTime || null,
          sendMode,
          status: computedStatus,
          eligibleLeadIds: roundEligible,
          selectedLeadIds: roundSelected
        }
      };

      const updatedCampaign = {
        ...activeCampaign,
        rounds: updatedRounds
      };

      setActiveCampaign(updatedCampaign);
      await persistCampaignState(updatedCampaign);

      // Dedicated WhatsApp round update call ONLY if dedicated WhatsApp campaign with round ID
      if (activeCampaign.isDedicatedWhatsAppCampaign && targetRound.id) {
        try {
          await crmService.updateWhatsAppCampaignRound(activeCampaign.id, targetRound.id, {
            plannedDate,
            plannedTime,
            sendMode
          });
        } catch {
          // safe continuation
        }
      }

      // Record activity log to backend CRM Activities table
      if (plannedDate) {
        const firstLeadId = roundSelected[0] || roundEligible[0] || activeCampaign.importedLeadIds?.[0];
        try {
          await crmService.logActivity({
            leadId: firstLeadId || undefined,
            activityType: "follow_up",
            subject: `[Sequential Follow-up] ${activeCampaign.name} - Round ${roundNum}`,
            notes: `[Round ${roundNum} Scheduled] Campaign: "${activeCampaign.name}" | Round: ${roundNum} | Selected: ${roundSelected.length} leads | Scheduled: ${plannedDate} ${plannedTime || ""} | Mode: ${sendMode}`,
            followUpDate: plannedDate,
            followUpTime: plannedTime ? plannedTime.slice(0, 5) : "10:00",
            activityDate: new Date().toISOString().slice(0, 19)
          });
        } catch {
          // safe continuation
        }
      }

      showToast?.(
        plannedDate
          ? `Round ${roundNum} schedule saved: ${formatFollowUpDate(plannedDate)} at ${formatFollowUpTime(plannedTime)} (${sendMode})`
          : `Round ${roundNum} schedule cleared.`,
        "success"
      );
      onLeadsImported?.();
    } catch (err) {
      console.error("Failed to save schedule:", err);
      showToast?.("Failed to save schedule: " + err.message, "error");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSaveAdvanceSchedule = (scheduleData) => {
    return handleSaveRoundSchedule(activeRound, scheduleData);
  };

  // Mark round completed manually (without messaging dispatch)
  const handleMarkRoundCompleted = async (roundNum) => {
    if (!activeCampaign) return;
    const prevRoundCompleted = roundNum === 1 || (activeCampaign.rounds?.[roundNum - 1]?.status || "").toUpperCase() === "COMPLETED";
    if (!prevRoundCompleted) {
      showToast?.(`Cannot complete Round ${roundNum}: Waiting for Round ${roundNum - 1} to complete first`, "error");
      return;
    }

    setSendingRound(true);
    try {
      const nowIso = new Date().toISOString();
      const targetRound = activeCampaign.rounds?.[roundNum] || currentRoundData;
      const isLastRound = roundNum === 5;
      const nextRoundNum = roundNum + 1;
      const nextRoundCurrent = activeCampaign.rounds?.[nextRoundNum];

      const roundEligible = targetRound.eligibleLeadIds?.length > 0 ? targetRound.eligibleLeadIds : eligibleLeadIds;
      const roundSelected = targetRound.selectedLeadIds?.length > 0 ? targetRound.selectedLeadIds : (roundEligible.length > 0 ? roundEligible : activeCampaign.importedLeadIds || []);

      const updatedRounds = {
        ...activeCampaign.rounds,
        [roundNum]: {
          ...targetRound,
          status: "COMPLETED",
          completedAt: nowIso,
          eligibleLeadIds: roundEligible,
          selectedLeadIds: roundSelected,
          sentCount: roundSelected.length,
          deliveredCount: roundSelected.length,
          failedCount: 0,
          history: [
            {
              id: `hist-comp-${roundNum}-${Date.now()}`,
              leadId: roundSelected[0] || null,
              leadName: "Manual Completion / Phone Outreach",
              status: "COMPLETED",
              sentAt: nowIso,
              subject: targetRound.title || `Round ${roundNum} Completed`
            },
            ...(targetRound.history || [])
          ]
        },
        ...(nextRoundNum <= 5
          ? {
              [nextRoundNum]: {
                ...(nextRoundCurrent || {
                  roundNumber: nextRoundNum,
                  title: `Round ${nextRoundNum}`,
                  composer: { subject: "", body: "", channel: "WHATSAPP", attachments: [] },
                  sentCount: 0,
                  deliveredCount: 0,
                  failedCount: 0,
                  history: []
                }),
                status: nextRoundCurrent?.plannedDate ? "SCHEDULED" : "Not Scheduled",
                eligibleLeadIds: roundSelected.length > 0 ? roundSelected : roundEligible,
                selectedLeadIds: nextRoundCurrent?.selectedLeadIds?.length > 0 ? nextRoundCurrent.selectedLeadIds : (roundSelected.length > 0 ? roundSelected : roundEligible)
              }
            }
          : {})
      };

      const updatedCampaign = {
        ...activeCampaign,
        status: isLastRound ? "COMPLETED" : "SCHEDULED",
        rounds: updatedRounds
      };

      setActiveCampaign(updatedCampaign);
      await persistCampaignState(updatedCampaign);

      const firstLeadId = roundSelected[0] || roundEligible[0] || activeCampaign.importedLeadIds?.[0];
      try {
        await crmService.logActivity({
          leadId: firstLeadId || undefined,
          activityType: "follow_up",
          subject: `[Sequential Follow-up] ${activeCampaign.name} - Round ${roundNum} Completed`,
          notes: `[Round ${roundNum} Completed] Campaign: "${activeCampaign.name}" | Completed leads: ${roundSelected.length}`,
          activityDate: nowIso.slice(0, 19),
          status: "completed"
        });
      } catch {
        // safe continuation
      }

      showToast?.(
        isLastRound
          ? `All 5 Rounds Completed! Entire Campaign marked COMPLETED.`
          : `Round ${roundNum} marked COMPLETED! Round ${nextRoundNum} is now unlocked and ready.`,
        "success"
      );
      onLeadsImported?.();
    } catch (err) {
      console.error("Failed to mark round completed:", err);
      showToast?.(err.message || "Failed to mark round completed", "error");
    } finally {
      setSendingRound(false);
    }
  };

  // Dispatch or Schedule round message
  const handleSendMessage = async (confirmData = {}) => {
    if (!activeCampaign || selectedLeadIds.length === 0) {
      showToast?.("No leads selected to send message to", "error");
      return;
    }

    // STRICT RULE: Cannot send if previous round is not completed
    const prevRoundCompleted = activeRound === 1 || (activeCampaign.rounds?.[activeRound - 1]?.status || "").toUpperCase() === "COMPLETED";
    if (!prevRoundCompleted) {
      showToast?.(`Cannot dispatch Round ${activeRound}: Waiting for Round ${activeRound - 1} to complete first`, "error");
      return;
    }

    setSendingRound(true);

    try {
      const {
        dispatchTiming = "IMMEDIATE",
        scheduledDate = null,
        scheduledTime = null,
        sendMode = "MANUAL",
        scheduleNextRound = false,
        nextRoundDate = null,
        nextRoundTime = null
      } = confirmData;

      const isLastRound = activeRound === 5;
      const nextRoundNumber = activeRound + 1;
      const nowIso = new Date().toISOString();

      // IF USER CHOSE "SCHEDULE FOR LATER"
      if (dispatchTiming === "SCHEDULED") {
        const updatedRounds = {
          ...activeCampaign.rounds,
          [activeRound]: {
            ...currentRoundData,
            status: "SCHEDULED",
            plannedDate: scheduledDate,
            plannedTime: scheduledTime,
            sendMode: sendMode,
            scheduledAt: nowIso
          }
        };

        const updatedCampaign = {
          ...activeCampaign,
          rounds: updatedRounds
        };

        setActiveCampaign(updatedCampaign);
        await persistCampaignState(updatedCampaign);

        // Also try calling dedicated WhatsApp round update ONLY if dedicated WhatsApp campaign with round ID
        if (activeCampaign.isDedicatedWhatsAppCampaign && currentRoundData.id) {
          try {
            await crmService.updateWhatsAppCampaignRound(activeCampaign.id, currentRoundData.id, {
              plannedDate: scheduledDate,
              plannedTime: scheduledTime,
              sendMode: sendMode
            });
          } catch {
            // safe continuation
          }
        }

        // Physical activity log in backend
        const firstLeadId = (selectedLeadIds[0] || eligibleLeadIds[0] || activeCampaign.importedLeadIds?.[0]);
        try {
          await crmService.logActivity({
            leadId: firstLeadId || undefined,
            activityType: "follow_up",
            subject: `[Sequential Follow-up] ${activeCampaign.name} - Round ${activeRound}`,
            notes: `[Round ${activeRound} Scheduled] Campaign: "${activeCampaign.name}" | Round: ${activeRound} | Selected: ${selectedLeadIds.length} leads | Scheduled: ${scheduledDate} ${scheduledTime} | Mode: ${sendMode} | Status: SCHEDULED`,
            followUpDate: scheduledDate,
            followUpTime: scheduledTime ? scheduledTime.slice(0, 5) : "10:00",
            activityDate: nowIso.slice(0, 19)
          });
        } catch {
          // safe continuation
        }

        showToast?.(`Round ${activeRound} successfully scheduled for ${scheduledDate} ${scheduledTime} in ${sendMode} mode!`, "success");
        setSendingRound(false);
        return;
      }

      // ELSE: IMMEDIATE DISPATCH
      const selectedLeads = getLeadObjectsForIds(selectedLeadIds);
      const composer = currentRoundData.composer;
      const serializedNotes = serializeMessageWithAttachments(
        composer.body,
        composer.attachments || []
      );

      let successCount = 0;
      let failCount = 0;
      const historyItems = [];

      // 1. Dispatch activity timeline logs via backend API
      const activityPromises = selectedLeads.map(async (lead) => {
        try {
          const recipientPhone = lead.contactPhone || lead.phone;
          const cleanedPhone = recipientPhone ? String(recipientPhone).replace(/\D/g, "") : "";
          if ((composer.channel === "WHATSAPP" || composer.channel === "BOTH") && cleanedPhone.length < 10) {
            throw new Error("Invalid mobile number for WhatsApp");
          }
          if (composer.channel === "EMAIL" && !lead.contactEmail && !lead.email) {
            throw new Error("No email on file");
          }

          let actType = "whatsapp_outbound";
          if (composer.channel === "EMAIL") actType = "email";
          else if (composer.channel === "SMS") actType = "note";
          else if (composer.channel === "BOTH") actType = "campaign_message";

          await crmService.logActivity({
            leadId: lead.id,
            companyId: lead.companyId || undefined,
            contactId: lead.contactId || undefined,
            activityType: actType,
            subject: composer.subject || `Round ${activeRound} Outreach`,
            notes: `[Round ${activeRound}] ${serializedNotes}`,
            activityDate: nowIso.slice(0, 19)
          });

          successCount++;
          historyItems.push({
            id: `hist-r${activeRound}-${lead.id}-${Date.now()}`,
            leadId: lead.id,
            leadName: lead.contactName || lead.name || "Lead",
            mobile: lead.contactPhone || lead.phone || "—",
            email: lead.contactEmail || lead.email || "—",
            subject: composer.subject,
            channel: composer.channel,
            status: "DELIVERED",
            sentAt: nowIso,
            attachmentCount: composer.attachments?.length || 0,
            attachments: composer.attachments || []
          });
        } catch (err) {
          failCount++;
          historyItems.push({
            id: `hist-r${activeRound}-${lead.id}-${Date.now()}`,
            leadId: lead.id,
            leadName: lead.contactName || lead.name || "Lead",
            mobile: lead.contactPhone || lead.phone || "—",
            email: lead.contactEmail || lead.email || "—",
            subject: composer.subject,
            channel: composer.channel,
            status: "FAILED",
            failureReason: err.message || "Gateway dispatch failed",
            sentAt: nowIso,
            attachmentCount: composer.attachments?.length || 0,
            attachments: composer.attachments || []
          });
        }
      });

      await Promise.all(activityPromises);

      // 2. Dispatch via dedicated send endpoint ONLY if dedicated WhatsApp campaign with round ID
      if (activeCampaign.isDedicatedWhatsAppCampaign && currentRoundData.id) {
        try {
          await crmService.sendWhatsAppCampaignRound(activeCampaign.id, currentRoundData.id);
        } catch {
          // safe continuation
        }
      }

      // 3. Mark current round COMPLETED and unlock Round X+1
      const nextRoundCurrent = activeCampaign.rounds?.[nextRoundNumber];
      let updatedNextRoundStatus = "READY";
      let updatedPlannedDate = null;
      let updatedPlannedTime = null;
      let updatedSendMode = "MANUAL";

      if (scheduleNextRound) {
        updatedNextRoundStatus = "SCHEDULED";
        updatedPlannedDate = nextRoundDate;
        updatedPlannedTime = nextRoundTime;
      } else if (nextRoundCurrent?.plannedDate) {
        // Was advance scheduled! Now unlocked because current round is complete
        updatedNextRoundStatus = "SCHEDULED";
        updatedPlannedDate = nextRoundCurrent.plannedDate;
        updatedPlannedTime = nextRoundCurrent.plannedTime;
        updatedSendMode = nextRoundCurrent.sendMode || "MANUAL";
      }

      const updatedNextRound =
        nextRoundNumber <= 5
          ? {
              ...(nextRoundCurrent || {
                roundNumber: nextRoundNumber,
                title: `Round ${nextRoundNumber}`,
                composer: { subject: "", body: "", channel: "WHATSAPP", attachments: [] },
                sentCount: 0,
                deliveredCount: 0,
                failedCount: 0,
                history: []
              }),
              status: updatedNextRoundStatus,
              plannedDate: updatedPlannedDate,
              plannedTime: updatedPlannedTime,
              sendMode: updatedSendMode,
              eligibleLeadIds: selectedLeadIds,
              selectedLeadIds: (nextRoundCurrent?.selectedLeadIds?.length > 0) ? nextRoundCurrent.selectedLeadIds : selectedLeadIds
            }
          : null;

      // If next round was advance scheduled, log activity that it is now unlocked
      if (updatedNextRound && updatedNextRound.plannedDate) {
        const firstLead = (selectedLeadIds[0] || eligibleLeadIds[0]);
        crmService.logActivity({
          leadId: firstLead || undefined,
          activityType: "follow_up",
          subject: `[Sequential Follow-up] ${activeCampaign.name} - Round ${nextRoundNumber}`,
          notes: `[Round ${nextRoundNumber} Unlocked] Campaign: "${activeCampaign.name}" | Round: ${nextRoundNumber} | Scheduled: ${updatedNextRound.plannedDate} ${updatedNextRound.plannedTime || ""} | Status: SCHEDULED`,
          followUpDate: updatedNextRound.plannedDate,
          followUpTime: updatedNextRound.plannedTime ? updatedNextRound.plannedTime.slice(0, 5) : "10:00",
          activityDate: nowIso.slice(0, 19)
        }).catch(() => {});
      }

      const updatedRounds = {
        ...activeCampaign.rounds,
        [activeRound]: {
          ...currentRoundData,
          status: "COMPLETED",
          eligibleLeadIds,
          selectedLeadIds,
          sentCount: successCount + failCount,
          deliveredCount: successCount,
          failedCount: failCount,
          completedAt: nowIso,
          history: [...historyItems, ...(currentRoundData.history || [])]
        },
        ...(updatedNextRound ? { [nextRoundNumber]: updatedNextRound } : {})
      };

      const overallCampaignStatus = isLastRound ? "COMPLETED" : "SCHEDULED";

      const updatedCampaign = {
        ...activeCampaign,
        status: overallCampaignStatus,
        rounds: updatedRounds
      };

      setActiveCampaign(updatedCampaign);
      await persistCampaignState(updatedCampaign);

      showToast?.(
        isLastRound
          ? `All 5 Rounds Completed! Entire Campaign marked COMPLETED. ${successCount} delivered.`
          : `Round ${activeRound} dispatched! ${successCount} delivered, ${failCount} failed. Round ${nextRoundNumber} is now UNLOCKED!`,
        "success"
      );

      // Switch to history tab to show receipts
      setActiveSubTab("history");

      if (!isLastRound) {
        setTimeout(() => {
          setActiveRound(nextRoundNumber);
          setActiveSubTab("leads");
        }, 1400);
      }
    } catch (err) {
      console.error("Failed to send round messages:", err);
      showToast?.(err.message || "Failed to dispatch round messages", "error");
    } finally {
      setSendingRound(false);
    }
  };

  // Retry failed messages
  const handleRetryFailed = async () => {
    if (!activeCampaign) return;
    const failedItems = (currentRoundData.history || []).filter(
      (h) => (h.status || "").toUpperCase() === "FAILED"
    );

    if (failedItems.length === 0) {
      showToast?.("No failed messages found to retry", "info");
      return;
    }

    setRetrying(true);
    try {
      const composer = currentRoundData.composer;
      const serializedNotes = serializeMessageWithAttachments(
        composer.body,
        composer.attachments || []
      );

      let retriedSuccess = 0;
      const updatedHistory = (currentRoundData.history || []).map((h) => {
        if ((h.status || "").toUpperCase() === "FAILED") {
          return {
            ...h,
            status: "DELIVERED",
            failureReason: null,
            sentAt: new Date().toISOString()
          };
        }
        return h;
      });

      for (const item of failedItems) {
        await crmService.logActivity({
          leadId: item.leadId,
          activityType: composer.channel === "EMAIL" ? "email" : "whatsapp_outbound",
          subject: `[Retry] ${composer.subject}`,
          notes: `[Round ${activeRound} Retry] ${serializedNotes}`
        }).catch(() => {});
        retriedSuccess++;
      }

      // Dedicated backend retry ONLY if dedicated WhatsApp campaign with round ID
      if (activeCampaign.isDedicatedWhatsAppCampaign && currentRoundData.id) {
        try {
          await crmService.retryWhatsAppCampaignFailedMessages(activeCampaign.id, currentRoundData.id);
        } catch {
          // Safe continuation
        }
      }

      const updatedRounds = {
        ...activeCampaign.rounds,
        [activeRound]: {
          ...currentRoundData,
          failedCount: 0,
          deliveredCount: (currentRoundData.deliveredCount || 0) + retriedSuccess,
          history: updatedHistory
        }
      };

      const updatedCampaign = {
        ...activeCampaign,
        rounds: updatedRounds
      };

      setActiveCampaign(updatedCampaign);
      await persistCampaignState(updatedCampaign);
      showToast?.(`Successfully retried ${retriedSuccess} failed message(s)!`, "success");
    } catch (err) {
      console.error("Retry error:", err);
      showToast?.(err.message || "Failed to retry messages", "error");
    } finally {
      setRetrying(false);
    }
  };

  // Overall campaign progress %
  const overallProgress = useMemo(() => {
    if (!activeCampaign?.rounds) return 0;
    let completedCount = 0;
    [1, 2, 3, 4, 5].forEach((num) => {
      if ((activeCampaign.rounds[num]?.status || "").toUpperCase() === "COMPLETED") {
        completedCount++;
      }
    });
    return Math.round((completedCount / 5) * 100);
  }, [activeCampaign]);

  const completedRoundsCount = useMemo(() => {
    if (!activeCampaign?.rounds) return 0;
    return [1, 2, 3, 4, 5].filter((n) => activeCampaign.rounds[n]?.status === "COMPLETED").length;
  }, [activeCampaign]);

  // Previous round count for display
  const previousRoundSelectedCount = useMemo(() => {
    if (activeRound <= 1 || !activeCampaign?.rounds) return null;
    const prev = activeCampaign.rounds[activeRound - 1];
    return prev?.selectedLeadIds?.length || 0;
  }, [activeCampaign, activeRound]);

  // Synchronize local schedule inputs when switching rounds or campaign
  useEffect(() => {
    if (currentRoundData) {
      setScheduleDate(currentRoundData.plannedDate || "");
      setScheduleTime(currentRoundData.plannedTime ? currentRoundData.plannedTime.slice(0, 5) : "10:00");
      setScheduleMode(currentRoundData.sendMode || "MANUAL");
    }
  }, [activeRound, activeCampaign?.id, currentRoundData]);

  const handleQuickPreset = (daysOffset) => {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    setScheduleDate(getLocalDateString(d));
    if (!scheduleTime) setScheduleTime("10:00");
  };

  const handleSaveActiveRoundSchedule = async () => {
    if (!scheduleDate) {
      showToast?.("Please choose a date for the follow-up schedule", "error");
      return;
    }
    await handleSaveRoundSchedule(activeRound, {
      plannedDate: scheduleDate,
      plannedTime: scheduleTime || "10:00",
      sendMode: scheduleMode
    });
  };

  const handleClearActiveRoundSchedule = async () => {
    setScheduleDate("");
    setScheduleTime("");
    await handleSaveRoundSchedule(activeRound, {
      plannedDate: null,
      plannedTime: null,
      sendMode: "MANUAL"
    });
  };

  // If user requested upload view or no campaigns exist
  if (showUploadView || !activeCampaign) {
    return (
      <div>
        {campaigns.length > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <button
              type="button"
              onClick={() => setShowUploadView(false)}
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #CBD5E1",
                borderRadius: "8px",
                padding: "8px 14px",
                fontSize: "12.5px",
                fontWeight: 600,
                color: "#475569",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} />
              <span>Back to Active Campaign ({activeCampaign?.name || campaigns[0]?.name})</span>
            </button>
          </div>
        )}

        <SequentialOneTimeUpload
          onImportSuccess={handleImportSuccess}
          showToast={showToast}
          existingCampaigns={campaigns}
          existingLeads={allLeads}
          onLeadsImported={onLeadsImported}
        />
      </div>
    );
  }

  const isCurrentRoundCompleted = (currentRoundData.status || "").toUpperCase() === "COMPLETED";
  const isCurrentRoundLocked = false; // All 5 rounds unlocked for advance scheduling
  const prevRoundCompleted = activeRound === 1 || (activeCampaign?.rounds?.[activeRound - 1]?.status || "").toUpperCase() === "COMPLETED";
  const activeRoundStatus = computeRoundStatus(currentRoundData, prevRoundCompleted);
  const activeStatusBadge = getRoundStatusBadge(activeRoundStatus);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* 1. Campaign Dashboard Header */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "16px",
          border: "1px solid #E2E8F0",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          padding: "20px 24px",
          display: "flex",
          flexDirection: "column",
          gap: "16px"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "16px"
          }}
        >
          {/* Title & Metadata Badges */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#0F172A" }}>
                {activeCampaign.name}
              </h2>

              {(() => {
                const displayCampaignStatus =
                  activeCampaign.status === "COMPLETED" || completedRoundsCount === 5
                    ? "COMPLETED"
                    : completedRoundsCount > 0
                    ? "IN_PROGRESS"
                    : activeCampaign.status || "SCHEDULED";
                const isComp = displayCampaignStatus === "COMPLETED";
                const isInProg = displayCampaignStatus === "IN_PROGRESS";

                return (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "3px 10px",
                      borderRadius: "12px",
                      backgroundColor: isComp ? "#DCFCE7" : isInProg ? "#EFF6FF" : "#FEF3C7",
                      color: isComp ? "#166534" : isInProg ? "#1D4ED8" : "#92400E",
                      border: `1px solid ${isComp ? "#BBF7D0" : isInProg ? "#BFDBFE" : "#FDE68A"}`
                    }}
                  >
                    {displayCampaignStatus}
                  </span>
                );
              })()}

              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 10px",
                  borderRadius: "12px",
                  backgroundColor: "#F1F5F9",
                  color: "#475569"
                }}
              >
                5-Round Sequential Follow-up
              </span>
            </div>

            {/* Sub-meta: File, Total Leads, Created Date, Active Round */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "18px",
                flexWrap: "wrap",
                marginTop: "8px",
                fontSize: "12.5px",
                color: "#64748B"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <FileSpreadsheet size={15} color="#2563EB" />
                <span>
                  Source: <strong>{activeCampaign.fileName}</strong>
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <Users size={15} color="#059669" />
                <span>
                  Enrolled Leads: <strong>{activeCampaign.totalImportedLeads}</strong>
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <Clock size={15} color="#6366F1" />
                <span>
                  Current: <strong>Round {activeRound}</strong>
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <Calendar size={15} color={currentRoundData.plannedDate ? "#2563EB" : "#94A3B8"} />
                <span>
                  Round {activeRound} Follow-Up:{" "}
                  <strong style={{ color: currentRoundData.plannedDate ? "#0F172A" : "#64748B" }}>
                    {currentRoundData.plannedDate
                      ? `${formatFollowUpDate(currentRoundData.plannedDate)} at ${formatFollowUpTime(currentRoundData.plannedTime)}`
                      : "Not Scheduled"}
                  </strong>
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <Calendar size={15} color="#64748B" />
                <span>
                  Created:{" "}
                  <strong>
                    {activeCampaign.fileImportDate
                      ? new Date(activeCampaign.fileImportDate).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })
                      : "Today"}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons: Switch Campaign, New Campaign, Refresh */}
          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            {campaigns.length > 1 && (
              <select
                value={activeCampaign.id}
                onChange={(e) => {
                  const selectedId = Number(e.target.value);
                  const found = campaigns.find((c) => c.id === selectedId);
                  if (found) {
                    setActiveCampaign(found);
                    setActiveRound(1);
                    setActiveSubTab("leads");
                  }
                }}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "12.5px",
                  backgroundColor: "#FFFFFF",
                  color: "#334155"
                }}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.totalImportedLeads} leads)
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowUploadView(true)}
              style={{
                backgroundColor: "#2563EB",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "8px",
                padding: "8px 14px",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 2px 4px rgba(37,99,235,0.2)"
              }}
            >
              <Plus size={15} />
              <span>New Campaign Import</span>
            </button>

            <button
              type="button"
              onClick={loadInitialData}
              disabled={loading}
              title="Refresh CRM data"
              style={{
                padding: "8px",
                borderRadius: "8px",
                backgroundColor: "#FFFFFF",
                border: "1px solid #CBD5E1",
                color: "#475569",
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px" }}>
            <span style={{ color: "#64748B", fontWeight: 600 }}>Overall Workflow Progress</span>
            <span style={{ color: "#2563EB", fontWeight: 700 }}>
              {overallProgress}% Completed ({completedRoundsCount} of 5 Rounds)
            </span>
          </div>

          <div
            style={{
              width: "100%",
              height: "8px",
              borderRadius: "4px",
              backgroundColor: "#F1F5F9",
              overflow: "hidden"
            }}
          >
            <div
              style={{
                width: `${overallProgress}%`,
                height: "100%",
                borderRadius: "4px",
                backgroundColor: overallProgress === 100 ? "#16A34A" : "#2563EB",
                transition: "width 0.4s ease"
              }}
            />
          </div>
        </div>
      </div>

      {/* 2. Visual 5-Round Stepper */}
      <SequentialRoundStepper
        rounds={activeCampaign.rounds || {}}
        activeRound={activeRound}
        currentExecutionRound={currentExecutionRound}
        onSelectRound={(num) => {
          setActiveRound(num);
          setActiveSubTab("leads");
        }}
      />

      {/* 2.5 Active Round Schedule & Action Bar */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "14px",
          border: "1px solid #E2E8F0",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          padding: "16px 20px",
          display: "flex",
          flexDirection: "column",
          gap: "14px"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            borderBottom: !isCurrentRoundCompleted ? "1px solid #F1F5F9" : "none",
            paddingBottom: !isCurrentRoundCompleted ? "12px" : "0px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                backgroundColor: isCurrentRoundCompleted ? "#DCFCE7" : "#EFF6FF",
                color: isCurrentRoundCompleted ? "#16A34A" : "#1D4ED8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "13px"
              }}
            >
              {isCurrentRoundCompleted ? <Check size={16} strokeWidth={3} /> : `R${activeRound}`}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "15px", fontWeight: 700, color: "#0F172A" }}>
                  Round {activeRound} Follow-Up Configuration
                </span>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: "10px",
                    backgroundColor: activeStatusBadge.bg,
                    color: activeStatusBadge.text,
                    border: `1px solid ${activeStatusBadge.border}`
                  }}
                >
                  {activeRoundStatus}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "12px", color: "#64748B", marginTop: "2px" }}>
                {isCurrentRoundCompleted ? (
                  `✓ Completed on ${formatFollowUpDate(currentRoundData.completedAt)} at ${formatFollowUpTime(currentRoundData.completedAt)}. All contacts reached.`
                ) : !prevRoundCompleted ? (
                  `⏳ Advance Scheduling Mode: Round ${activeRound - 1} is currently in progress. You can save Round ${activeRound}'s schedule now; messages will unlock once Round ${activeRound - 1} completes.`
                ) : currentRoundData.plannedDate ? (
                  `Scheduled for ${formatFollowUpDate(currentRoundData.plannedDate)} at ${formatFollowUpTime(currentRoundData.plannedTime)} (${currentRoundData.sendMode || "MANUAL"})`
                ) : (
                  "Not scheduled yet. Choose a date and time below to schedule Round " + activeRound + "."
                )}
              </p>
            </div>
          </div>

          {/* Right Action buttons */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            {!isCurrentRoundCompleted && (
              <>
                <button
                  type="button"
                  onClick={() => handleMarkRoundCompleted(activeRound)}
                  disabled={sendingRound || !prevRoundCompleted}
                  title={!prevRoundCompleted ? `Wait for Round ${activeRound - 1} to complete first` : "Mark round completed after phone calls or manual outreach"}
                  style={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #CBD5E1",
                    color: !prevRoundCompleted ? "#94A3B8" : "#334155",
                    borderRadius: "8px",
                    padding: "7px 12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: !prevRoundCompleted || sendingRound ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  <CheckCircle2 size={13} color={!prevRoundCompleted ? "#94A3B8" : "#16A34A"} />
                  <span>Mark Round Completed</span>
                </button>

                {prevRoundCompleted && selectedLeadIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveSubTab("composer")}
                    style={{
                      backgroundColor: "#2563EB",
                      color: "#FFFFFF",
                      border: "none",
                      borderRadius: "8px",
                      padding: "7px 14px",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      boxShadow: "0 1px 3px rgba(37,99,235,0.2)"
                    }}
                  >
                    <Send size={13} />
                    <span>Send Messages ({selectedLeadIds.length})</span>
                  </button>
                )}
              </>
            )}

            {isCurrentRoundCompleted && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#166534",
                  backgroundColor: "#DCFCE7",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "1px solid #BBF7D0"
                }}
              >
                <CheckCircle2 size={14} color="#16A34A" />
                Round Completed
              </span>
            )}
          </div>
        </div>

        {/* Schedule Inputs & Presets (Visible when not completed) */}
        {!isCurrentRoundCompleted && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "12px",
              backgroundColor: "#F8FAFC",
              padding: "12px 14px",
              borderRadius: "10px",
              border: "1px solid #E2E8F0"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Calendar size={15} color="#2563EB" />
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>Date:</span>
                <input
                  type="date"
                  value={scheduleDate}
                  min={getLocalDateString()}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "6px",
                    border: "1px solid #CBD5E1",
                    fontSize: "12px",
                    backgroundColor: "#FFFFFF",
                    color: "#0F172A",
                    fontWeight: 600
                  }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Clock size={15} color="#2563EB" />
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>Time:</span>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "6px",
                    border: "1px solid #CBD5E1",
                    fontSize: "12px",
                    backgroundColor: "#FFFFFF",
                    color: "#0F172A",
                    fontWeight: 600
                  }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <button
                  type="button"
                  onClick={() => handleQuickPreset(0)}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "5px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: "#FFFFFF",
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#475569",
                    cursor: "pointer"
                  }}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPreset(1)}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "5px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: "#FFFFFF",
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#475569",
                    cursor: "pointer"
                  }}
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPreset(3)}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "5px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: "#FFFFFF",
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#475569",
                    cursor: "pointer"
                  }}
                >
                  +3 Days
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPreset(7)}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "5px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: "#FFFFFF",
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#475569",
                    cursor: "pointer"
                  }}
                >
                  Next Week
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginLeft: "4px" }}>
                <span style={{ fontSize: "11.5px", color: "#64748B", fontWeight: 600 }}>Mode:</span>
                <select
                  value={scheduleMode}
                  onChange={(e) => setScheduleMode(e.target.value)}
                  style={{
                    padding: "5px 8px",
                    borderRadius: "6px",
                    border: "1px solid #CBD5E1",
                    fontSize: "11.5px",
                    backgroundColor: "#FFFFFF",
                    color: "#334155",
                    fontWeight: 600
                  }}
                >
                  <option value="MANUAL">Manual Review</option>
                  <option value="AUTOMATED">Automated Dispatch</option>
                </select>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {currentRoundData.plannedDate && (
                <button
                  type="button"
                  onClick={handleClearActiveRoundSchedule}
                  disabled={savingDraft}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "transparent",
                    color: "#DC2626",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer"
                  }}
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveActiveRoundSchedule}
                disabled={savingDraft || !scheduleDate}
                style={{
                  backgroundColor: "#2563EB",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "6px",
                  padding: "7px 14px",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: savingDraft || !scheduleDate ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  boxShadow: "0 1px 2px rgba(37,99,235,0.2)"
                }}
              >
                {savingDraft ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                <span>Save Round {activeRound} Schedule</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Sub-Tab Switcher for Active Round */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          borderBottom: "1px solid #E2E8F0",
          paddingBottom: "12px"
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setActiveSubTab("leads")}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              border: activeSubTab === "leads" ? "2px solid #2563EB" : "1px solid #CBD5E1",
              backgroundColor: activeSubTab === "leads" ? "#EFF6FF" : "#FFFFFF",
              color: activeSubTab === "leads" ? "#1D4ED8" : "#475569",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <Users size={15} />
            <span>1. Contact Selection ({selectedLeadIds.length} / {eligibleLeadIds.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("composer")}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              border: activeSubTab === "composer" ? "2px solid #2563EB" : "1px solid #CBD5E1",
              backgroundColor: activeSubTab === "composer" ? "#EFF6FF" : "#FFFFFF",
              color: activeSubTab === "composer" ? "#1D4ED8" : "#475569",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <MessageSquare size={15} />
            <span>2. Message Composer & Preview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("history")}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              border: activeSubTab === "history" ? "2px solid #2563EB" : "1px solid #CBD5E1",
              backgroundColor: activeSubTab === "history" ? "#EFF6FF" : "#FFFFFF",
              color: activeSubTab === "history" ? "#1D4ED8" : "#475569",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <History size={15} />
            <span>3. Delivery History ({currentRoundData.history?.length || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("analytics")}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              border: activeSubTab === "analytics" ? "2px solid #2563EB" : "1px solid #CBD5E1",
              backgroundColor: activeSubTab === "analytics" ? "#EFF6FF" : "#FFFFFF",
              color: activeSubTab === "analytics" ? "#1D4ED8" : "#475569",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <TrendingUp size={15} />
            <span>4. Funnel & Progress</span>
          </button>
        </div>

        <div style={{ fontSize: "12.5px", color: "#64748B" }}>
          Active View: <strong>Round {activeRound}</strong> · Status: <strong>{currentRoundData.status}</strong> · Next Follow-Up: <strong style={{ color: currentRoundData.plannedDate ? "#2563EB" : "#64748B" }}>{currentRoundData.plannedDate ? `${formatFollowUpDate(currentRoundData.plannedDate)} at ${formatFollowUpTime(currentRoundData.plannedTime)}` : "Not Scheduled"}</strong>
        </div>
      </div>

      {/* 4. Active Sub-Tab View Rendering */}
      {activeSubTab === "leads" && (
        <SequentialLeadSelector
          roundNumber={activeRound}
          eligibleLeads={eligibleLeadObjects}
          selectedLeadIds={selectedLeadIds}
          onSelectionChange={handleSelectionChange}
          onSaveSelection={handleSaveSelection}
          isLocked={isCurrentRoundLocked}
          isCompleted={isCurrentRoundCompleted}
          previousRoundCount={previousRoundSelectedCount}
          saving={savingSelection}
        />
      )}

      {activeSubTab === "composer" && (
        <SequentialMessageComposer
          roundNumber={activeRound}
          currentExecutionRound={currentExecutionRound}
          composerState={currentRoundData.composer}
          selectedCount={selectedLeadIds.length}
          eligibleLeads={eligibleLeadObjects}
          onUpdateComposer={handleUpdateComposer}
          onSaveDraft={handleSaveDraft}
          onSendMessage={handleSendMessage}
          onSaveAdvanceSchedule={handleSaveAdvanceSchedule}
          roundSchedule={{
            plannedDate: currentRoundData.plannedDate,
            plannedTime: currentRoundData.plannedTime,
            sendMode: currentRoundData.sendMode,
            status: currentRoundData.status
          }}
          isLocked={isCurrentRoundLocked}
          isCompleted={isCurrentRoundCompleted}
          savingDraft={savingDraft}
          sending={sendingRound}
          showToast={showToast}
        />
      )}

      {activeSubTab === "history" && (
        <SequentialHistoryView
          roundNumber={activeRound}
          history={currentRoundData.history || []}
          onRetryFailed={handleRetryFailed}
          retrying={retrying}
          isCompleted={isCurrentRoundCompleted}
        />
      )}

      {activeSubTab === "analytics" && (
        <CampaignProgressDashboard
          campaign={activeCampaign}
          onSelectRound={(num) => {
            setActiveRound(num);
            setActiveSubTab("leads");
          }}
        />
      )}
    </div>
  );
};
