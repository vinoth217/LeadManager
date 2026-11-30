'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  Building,
  Mail,
  Phone,
  Calendar,
  Layers,
  CheckCircle2,
  RefreshCw,
  User,
  ShieldCheck,
  Clock,
  PhoneCall,
  Video,
  Edit2,
  Trash2,
  Check,
  ArrowRight,
  DollarSign,
  Briefcase,
  Wrench,
  Cpu,
  CheckSquare,
  Square,
  FileText,
  Send,
  ChevronRight,
  ShieldAlert,
  Zap,
  Tag,
  BadgeAlert,
  Star,
  TrendingUp,
  Target,
  MessageSquare,
  Download,
  Printer,
  FileDown,
  UploadCloud,
  Eye,
} from 'lucide-react';
import { Lead, Manager, ScheduledCall, WorkflowLevel, TechnicalDocument } from '@/types';
import { UserMetricHoverCard } from '@/components/UserMetricHoverCard';
import { downloadBRDDocument } from '@/lib/brdGenerator';
import { CallConnectModal, CallPlatform } from '@/components/CallConnectModal';
import { parseTranscriptFile } from '@/lib/transcriptFileParser';
import { isWithinReminderWindow, getMinutesUntilCall } from '@/lib/callReminder';
import {
  Level2PreIntegrationAccordion,
  Level2EvaluationPayload,
} from '@/components/Level2PreIntegrationAccordion';

interface LeadDetailModalProps {
  lead: Lead | null;
  managers: Manager[];
  currentUser?: Manager | null;
  onClose: () => void;
  onUpdateStatus: (id: string, status: Lead['status']) => Promise<any> | void;
  onReassign: (id: string, managerName: string) => Promise<any> | void;
  onAIRetriage: (id: string) => Promise<void>;
  onScheduleCall?: (id: string, scheduledCall: ScheduledCall | null) => Promise<any> | void;
  onLeadUpdated?: (updatedLead: Lead) => void;
}

// Helpers for formatted date and time display
function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function formatMonth(dateStr?: string): string {
  if (!dateStr) return 'NOV';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      return d.toLocaleDateString('en-US', { month: 'short' });
    }
  } catch {}
  return 'NOV';
}

function formatDay(dateStr?: string): string {
  if (!dateStr) return '01';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return String(parseInt(parts[2], 10));
    }
  } catch {}
  return '01';
}

function formatDisplayTime(timeStr?: string): string {
  if (!timeStr) return '';
  try {
    const parts = timeStr.split(':');
    if (parts.length >= 2) {
      let hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      return `${hours}:${minutes} ${ampm}`;
    }
    return timeStr;
  } catch {
    return timeStr;
  }
}

const TECH_STACK_OPTIONS = [
  'AWS',
  'Microsoft Azure',
  'Google Cloud',
  'Google Gemini LLM',
  'OpenAI / LangChain',
  'Next.js 14',
  'TypeScript',
  'Python / FastAPI',
  'Node.js',
  'PostgreSQL',
  'Docker & K8s',
  'React Native',
  'Flutter',
  'QA Automation',
  'Microservices',
];

export const LeadDetailModal: React.FC<LeadDetailModalProps> = ({
  lead,
  managers,
  currentUser,
  onClose,
  onUpdateStatus,
  onReassign,
  onAIRetriage,
  onScheduleCall,
  onLeadUpdated,
}) => {
  const [isRetriaging, setIsRetriaging] = useState(false);

  // Staged Lead Updates
  const [currentStatus, setCurrentStatus] = useState<Lead['status']>(lead?.status || 'NEW');
  const [currentManager, setCurrentManager] = useState<string>(lead?.manager || '');
  const [isSavingDone, setIsSavingDone] = useState(false);

  // Level & Basic Client Information State
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [emailVal, setEmailVal] = useState('');
  const [phoneVal, setPhoneVal] = useState('');
  const [focusAreaVal, setFocusAreaVal] = useState('');
  const [messageVal, setMessageVal] = useState('');
  const [budgetVal, setBudgetVal] = useState('');
  const [timelineVal, setTimelineVal] = useState('');
  const [callDiscussionVal, setCallDiscussionVal] = useState('');
  const [level1Notes, setLevel1Notes] = useState('');
  const [checkIdVerified, setCheckIdVerified] = useState(true);
  const [checkContactVerified, setCheckContactVerified] = useState(true);
  const [checkScopeDocumented, setCheckScopeDocumented] = useState(true);

  // AI Quality Rating & Conversion Ratio States
  const [hasEvaluatedCall, setHasEvaluatedCall] = useState<boolean>(false);
  const [qualityRatingVal, setQualityRatingVal] = useState<number>(0);
  const [qualityTierVal, setQualityTierVal] = useState<string>('Pending Call Discovery');
  const [conversionProbVal, setConversionProbVal] = useState<number>(0);
  const [conversionRatioVal, setConversionRatioVal] = useState<string>('Pending');
  const [conversionAnalysisVal, setConversionAnalysisVal] = useState<string>('');
  const [ratingBreakdownVal, setRatingBreakdownVal] = useState<{
    budgetScore: number;
    timelineScore: number;
    discussionScore: number;
    companyScore: number;
  }>({ budgetScore: 0, timelineScore: 0, discussionScore: 0, companyScore: 0 });
  const [isEvaluatingQuality, setIsEvaluatingQuality] = useState(false);
  const [evalSuccessMessage, setEvalSuccessMessage] = useState<string | null>(null);

  // Promotion States
  const [isPromotingToLevel2, setIsPromotingToLevel2] = useState(false);
  const [level2PromotionResult, setLevel2PromotionResult] = useState<{
    assignedTo: string;
    confidence: number;
    qualityScore?: number;
    conversionProbability?: number;
    conversionRatio?: string;
    reason: string;
    domain: string;
  } | null>(null);

  // Level 3 Tech Scoping State
  const [isEscalatingToTech, setIsEscalatingToTech] = useState(false);
  const [techFeasibility, setTechFeasibility] = useState<
    'Feasible' | 'Feasible with Constraints' | 'Needs Discovery' | 'Complex / High Effort'
  >('Feasible');
  const [techEffort, setTechEffort] = useState('2-4 Weeks');
  const [techNotes, setTechNotes] = useState('');
  const [selectedTechStack, setSelectedTechStack] = useState<string[]>([
    'TypeScript',
    'Next.js 14',
    'PostgreSQL',
  ]);
  const [isSavingTechReview, setIsSavingTechReview] = useState(false);
  const [techDocuments, setTechDocuments] = useState<TechnicalDocument[]>([]);
  const [isUploadingTechDoc, setIsUploadingTechDoc] = useState(false);
  const [previewTechDoc, setPreviewTechDoc] = useState<TechnicalDocument | null>(null);
  const techDocInputRef = useRef<HTMLInputElement>(null);

  // Dedicated Call Schedule State
  const [scheduledCall, setScheduledCall] = useState<ScheduledCall | null>(null);
  const [isEditingCall, setIsEditingCall] = useState(false);
  const [callDate, setCallDate] = useState('');
  const [callTime, setCallTime] = useState('11:00');
  const [callType, setCallType] = useState<ScheduledCall['type']>('Phone');
  const [callNotes, setCallNotes] = useState('');
  const [isSavingCall, setIsSavingCall] = useState(false);
  const [callSaveSuccess, setCallSaveSuccess] = useState(false);
  const [isDownloadingBRD, setIsDownloadingBRD] = useState(false);

  // Level 2 Pre-Integration Team Evaluation State
  const [level2Evaluation, setLevel2Evaluation] = useState<Level2EvaluationPayload>({
    level2CommercialViability: 'Moderate',
    level2DecisionAuthority: 'Unknown',
    level2ScopeClarity: 'Needs Discovery',
    level2CompetitorRisk: 'Low',
    level2GoNoGoVerdict: 'Pending Review',
    level2Notes: '',
  });
  const [isSavingLevel2Eval, setIsSavingLevel2Eval] = useState(false);
  const [level2EvalSaveSuccess, setLevel2EvalSaveSuccess] = useState(false);
  const [callModalPlatform, setCallModalPlatform] = useState<CallPlatform | null>(null);
  const [isSavingClientInfo, setIsSavingClientInfo] = useState(false);
  const [clientInfoSaveSuccess, setClientInfoSaveSuccess] = useState(false);
  const [isSavingDiscovery, setIsSavingDiscovery] = useState(false);
  const [discoverySaveSuccess, setDiscoverySaveSuccess] = useState(false);

  // AI Call Transcript Auto-Filler State
  const [isAutoFillerOpen, setIsAutoFillerOpen] = useState(false);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [isExtractingTranscript, setIsExtractingTranscript] = useState(false);
  const [transcriptExtractSuccess, setTranscriptExtractSuccess] = useState<string | null>(null);
  const [uploadedTranscriptName, setUploadedTranscriptName] = useState<string | null>(null);
  const [isParsingTranscriptFile, setIsParsingTranscriptFile] = useState(false);
  const transcriptFileInputRef = useRef<HTMLInputElement>(null);

  const handleTranscriptFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsingTranscriptFile(true);
    setUploadedTranscriptName(null);
    try {
      const extractedText = await parseTranscriptFile(file);
      if (!extractedText) {
        alert('Could not extract readable text from this file. Please try a .docx, .vtt, or .txt transcript.');
        return;
      }
      setTranscriptInput(extractedText);
      setUploadedTranscriptName(file.name);
      await handleExtractTranscript(extractedText);
    } catch (err) {
      console.error('Failed to parse transcript file:', err);
      alert('Failed to read transcript file. Please ensure it is a valid .docx, .doc, .vtt, or .txt file.');
    } finally {
      setIsParsingTranscriptFile(false);
      e.target.value = '';
    }
  };

  // Active Tab for Level-based view (tab design)
  const [activeLevel, setActiveLevel] = useState<1 | 2 | 3>((lead?.workflowLevel as 1 | 2 | 3) || 1);

  // Sync state whenever lead changes
  useEffect(() => {
    if (!lead?.id) return;

    setCurrentStatus(lead.status);
    setCurrentManager(lead.manager);

    // Hydrate Client Basic Information
    setCustomerName(lead.customer || '');
    setCompanyName(lead.company || '');
    setEmailVal(lead.email || '');
    setPhoneVal(lead.phone || '');
    setFocusAreaVal(lead.focusArea || '');
    setMessageVal(lead.message || '');
    setBudgetVal(lead.estimatedBudget || '');
    setTimelineVal(lead.timeline || '');
    setLevel1Notes(lead.levelData?.level1Notes || '');
    setCheckIdVerified(lead.levelData?.level1Verified ?? true);
    setLevel2PromotionResult(null);
    setActiveLevel((lead.workflowLevel as 1 | 2 | 3) || 1);

    // Hydrate Call Discussion & Quality Rating (strictly for Lead Manager call notes, not client web message)
    const initialCallDiscussion = lead.levelData?.level1CallDiscussion || '';
    setCallDiscussionVal(initialCallDiscussion);

    const hasPriorCallNotes = Boolean(
      lead.levelData?.level1CallDiscussion ||
      (lead.levelData?.level1Rating && lead.levelData.level1Rating > 0 && lead.estimatedBudget)
    );
    setHasEvaluatedCall(hasPriorCallNotes);

    const initialRating = Number(lead.levelData?.level1Rating || (hasPriorCallNotes ? lead.score : 0));
    setQualityRatingVal(initialRating);
    setQualityTierVal(
      initialRating >= 8.5
        ? 'High-Value Opportunity'
        : initialRating >= 7.2
        ? 'Strong Qualified'
        : initialRating > 0
        ? 'Standard Potential'
        : 'Pending Call Discovery'
    );
    const initialConvProb =
      lead.levelData?.level2ConversionProbability ||
      lead.aiInsights?.conversionProbability ||
      (initialRating > 0 ? Math.min(95, Math.max(30, Math.round(initialRating * 9.5))) : 0);
    setConversionProbVal(initialConvProb);
    setConversionRatioVal(
      lead.levelData?.level2ConversionRatio ||
        lead.aiInsights?.conversionRatio ||
        (initialConvProb > 0 ? `1 : ${(100 / initialConvProb).toFixed(2)}` : 'Pending')
    );
    setConversionAnalysisVal(lead.levelData?.level2ConversionAnalysis || lead.levelData?.level1RatingExplanation || '');
    setRatingBreakdownVal(
      initialRating > 0
        ? {
            budgetScore: lead.estimatedBudget ? Math.min(10, Math.round(initialRating * 10) / 10) : 0,
            timelineScore: lead.timeline ? Math.min(10, Math.round(initialRating * 10) / 10) : 0,
            discussionScore: initialCallDiscussion ? Math.min(10, Math.round(initialRating * 10) / 10) : 0,
            companyScore: lead.company ? Math.min(10, Math.round(initialRating * 10) / 10) : 0,
          }
        : { budgetScore: 0, timelineScore: 0, discussionScore: 0, companyScore: 0 }
    );
    setEvalSuccessMessage(null);

    // Hydrate Level 2 Pre-Integration Team Evaluation
    setLevel2Evaluation({
      level2CommercialViability: lead.levelData?.level2CommercialViability || 'Moderate',
      level2DecisionAuthority: lead.levelData?.level2DecisionAuthority || 'Unknown',
      level2ScopeClarity: lead.levelData?.level2ScopeClarity || 'Needs Discovery',
      level2CompetitorRisk: lead.levelData?.level2CompetitorRisk || 'Low',
      level2GoNoGoVerdict: lead.levelData?.level2GoNoGoVerdict || 'Pending Review',
      level2Notes: lead.levelData?.level2Notes || '',
    });
    setLevel2EvalSaveSuccess(false);

    // Hydrate Level 3 Tech Scoping (reset to defaults if lead has no Level 3 data)
    setTechFeasibility(lead.levelData?.level3Feasibility || 'Feasible');
    setTechEffort(lead.levelData?.level3EstimatedEffort || '2-4 Weeks');
    setTechNotes(lead.levelData?.level3Notes || '');
    setSelectedTechStack(
      lead.levelData?.level3TechStack && lead.levelData.level3TechStack.length > 0
        ? lead.levelData.level3TechStack
        : ['TypeScript', 'Next.js 14', 'PostgreSQL']
    );
    setTechDocuments(lead.levelData?.level3Documents || []);
    setPreviewTechDoc(null);

    if (lead.scheduledCall) {
      setScheduledCall(lead.scheduledCall);
      setCallDate(lead.scheduledCall.date);
      setCallTime(lead.scheduledCall.time);
      setCallType(lead.scheduledCall.type || 'Phone');
      setCallNotes(lead.scheduledCall.notes || '');
      setIsEditingCall(false);
    } else {
      setScheduledCall(null);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const yyyy = tomorrow.getFullYear();
      const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const dd = String(tomorrow.getDate()).padStart(2, '0');
      setCallDate(`${yyyy}-${mm}-${dd}`);
      setCallTime('11:00');
      setCallType('Phone');
      setCallNotes('');
      setIsEditingCall(false);
    }
  }, [lead?.id, lead?.status, lead?.manager, lead?.workflowLevel]);

  if (!lead) return null;

  const currentWorkflowLevel: WorkflowLevel = lead.workflowLevel || 1;

  const assignedManager =
    managers.find((m) => m.name === (currentManager || lead.manager)) ||
    managers.find((m) => m.name === lead.manager);

  const handleAIRun = async () => {
    setIsRetriaging(true);
    try {
      await onAIRetriage(lead.id);
    } finally {
      setIsRetriaging(false);
    }
  };

  const setQuickDate = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setCallDate(`${yyyy}-${mm}-${dd}`);
  };

  const handleSaveCall = async () => {
    if (!lead || !callDate || !callTime) return;
    setIsSavingCall(true);
    const scheduledCallData: ScheduledCall = {
      date: callDate,
      time: callTime,
      type: callType,
      notes: callNotes.trim(),
      status: 'Scheduled',
      updatedAt: new Date().toISOString(),
    };

    setScheduledCall(scheduledCallData);
    setIsEditingCall(false);

    try {
      if (onScheduleCall) {
        await onScheduleCall(lead.id, scheduledCallData);
      } else {
        await fetch(`/api/leads/${lead.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scheduledCall: scheduledCallData }),
        });
      }
      setCallSaveSuccess(true);
      setTimeout(() => setCallSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to schedule call:', err);
    } finally {
      setIsSavingCall(false);
    }
  };

  const handleToggleCallComplete = async () => {
    if (!lead || !scheduledCall) return;
    setIsSavingCall(true);
    const newStatus: ScheduledCall['status'] =
      scheduledCall.status === 'Completed' ? 'Scheduled' : 'Completed';
    const updatedCall: ScheduledCall = {
      ...scheduledCall,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };

    setScheduledCall(updatedCall);

    try {
      if (onScheduleCall) {
        await onScheduleCall(lead.id, updatedCall);
      } else {
        await fetch(`/api/leads/${lead.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scheduledCall: updatedCall }),
        });
      }
    } catch (err) {
      console.error('Failed to update call status:', err);
    } finally {
      setIsSavingCall(false);
    }
  };

  const handleCancelCall = async () => {
    if (!lead) return;
    setIsSavingCall(true);
    setScheduledCall(null);
    setIsEditingCall(false);

    try {
      if (onScheduleCall) {
        await onScheduleCall(lead.id, null);
      } else {
        await fetch(`/api/leads/${lead.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scheduledCall: null }),
        });
      }
    } catch (err) {
      console.error('Failed to cancel call:', err);
    } finally {
      setIsSavingCall(false);
    }
  };

  /**
   * AI CALL TRANSCRIPT AUTO-FILLER HANDLER:
   * Extracts Budget, Company, Timeline, Call Discussion, and Hand-off Notes from raw transcript.
   */
  const handleExtractTranscript = async (textToExtract?: string) => {
    const rawText = (textToExtract || transcriptInput).trim();
    if (!rawText) return;

    setIsExtractingTranscript(true);
    setTranscriptExtractSuccess(null);

    try {
      const res = await fetch('/api/leads/extract-transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: rawText,
          context: {
            customer: customerName,
            company: companyName,
            focusArea: focusAreaVal,
            message: messageVal,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.extraction) {
          if (data.extraction.budget) setBudgetVal(data.extraction.budget);
          if (data.extraction.company) setCompanyName(data.extraction.company);
          if (data.extraction.timeline) setTimelineVal(data.extraction.timeline);
          if (data.extraction.callDiscussion) setCallDiscussionVal(data.extraction.callDiscussion);
          if (data.extraction.handOffNotes) setLevel1Notes(data.extraction.handOffNotes);
          if (data.extraction.focusArea) setFocusAreaVal(data.extraction.focusArea);
        }

        if (data.evaluation) {
          setHasEvaluatedCall(true);
          setQualityRatingVal(data.evaluation.ratingOutOf10);
          setQualityTierVal(data.evaluation.qualityTier);
          setConversionProbVal(data.evaluation.conversionProbability);
          setConversionRatioVal(data.evaluation.conversionRatio);
          if (data.evaluation.breakdown) {
            setRatingBreakdownVal(data.evaluation.breakdown);
          }
          setConversionAnalysisVal(data.evaluation.summary);
        }

        setTranscriptExtractSuccess(
          `✔ Extracted: Budget (${data.extraction.budget}), Company (${data.extraction.company}), Timeline (${data.extraction.timeline}) & populated discussion notes!`
        );
        setTimeout(() => setTranscriptExtractSuccess(null), 6000);
      }
    } catch (err) {
      console.error('Error extracting call transcript:', err);
    } finally {
      setIsExtractingTranscript(false);
    }
  };

  /**
   * AI EVALUATE LEAD QUALITY & CONVERSION RATIO:
   * Evaluates the 4 core inputs:
   * 1. Client Budget
   * 2. Company Name
   * 3. Expected Timeline
   * 4. Detail Call Discussion
   */
  const handleEvaluateQuality = async () => {
    if (!lead?.id) return;
    setIsEvaluatingQuality(true);
    setEvalSuccessMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: customerName,
          company: companyName,
          estimatedBudget: budgetVal,
          timeline: timelineVal,
          callDiscussion: callDiscussionVal,
          message: messageVal,
          focusArea: focusAreaVal,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.evaluation) {
          setHasEvaluatedCall(true);
          setQualityRatingVal(data.evaluation.ratingOutOf10);
          setQualityTierVal(data.evaluation.qualityTier);
          setConversionProbVal(data.evaluation.conversionProbability);
          setConversionRatioVal(data.evaluation.conversionRatio);
          if (data.evaluation.breakdown) {
            setRatingBreakdownVal(data.evaluation.breakdown);
          }
          setConversionAnalysisVal(data.evaluation.summary);
          setEvalSuccessMessage(`AI Rating: ${data.evaluation.ratingOutOf10}/10 for Lead Manager • Level 2 Conversion Probability: ${data.evaluation.conversionProbability}% (${data.evaluation.conversionRatio})`);
          setTimeout(() => setEvalSuccessMessage(null), 4500);
        }
        if (data.lead && onLeadUpdated) {
          onLeadUpdated(data.lead);
        }
      }
    } catch (err) {
      console.error('Error evaluating lead quality:', err);
    } finally {
      setIsEvaluatingQuality(false);
    }
  };

  /**
   * LEVEL 1 -> LEVEL 2 PROMOTION HANDLER:
   * Level 1 Lead Manager submits client basic information:
   * 1. Client budget, 2. Company name, 3. Expected timeline, 4. Detail call discussion.
   * Gemini AI assigns Level 2 Sales specialist and provides conversion probability ratio!
   */
  const handlePromoteToLevel2 = async () => {
    if (!lead) return;
    setIsPromotingToLevel2(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/promote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLevel: 2,
          promotedBy: currentUser?.name || 'Lead Manager',
          notes: level1Notes || 'Basic client info and call discussion verified by Level 1 Lead Manager.',
          basicInfo: {
            customer: customerName,
            company: companyName,
            email: emailVal,
            phone: phoneVal,
            focusArea: focusAreaVal,
            message: messageVal,
            estimatedBudget: budgetVal,
            timeline: timelineVal,
            callDiscussion: callDiscussionVal,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.lead) {
          if (onLeadUpdated) onLeadUpdated(data.lead);
          setCurrentManager(data.lead.manager);
          setQualityRatingVal(data.qualityScore || qualityRatingVal);
          setConversionProbVal(data.conversionProbability || conversionProbVal);
          setConversionRatioVal(data.conversionRatio || conversionRatioVal);
          setConversionAnalysisVal(data.conversionAnalysis || '');
          setLevel2PromotionResult({
            assignedTo: data.lead.manager,
            confidence: data.confidence || 92,
            qualityScore: data.qualityScore || qualityRatingVal,
            conversionProbability: data.conversionProbability || 84,
            conversionRatio: data.conversionRatio || '1 : 1.19',
            reason: data.reason || 'Assigned based on domain expertise and capacity.',
            domain: data.domain || focusAreaVal,
          });
        }
      }
    } catch (err) {
      console.error('Error promoting lead to Level 2:', err);
    } finally {
      setIsPromotingToLevel2(false);
    }
  };

  /**
   * BUSINESS REQUIREMENT DOCUMENT (BRD) DOWNLOAD HANDLER:
   * Compiles all Level 1 intake inputs, call discussion notes, AI quality rating,
   * and Level 2 conversion probability metrics into a formatted BRD.
   */
  const handleDownloadBRD = (format: 'doc' | 'pdf' = 'doc') => {
    if (!lead) return;
    setIsDownloadingBRD(true);
    try {
      const mergedLead: Lead = {
        ...lead,
        customer: customerName || lead.customer,
        company: companyName || lead.company,
        email: emailVal || lead.email,
        phone: phoneVal || lead.phone,
        focusArea: focusAreaVal || lead.focusArea,
        message: messageVal || lead.message,
        estimatedBudget: budgetVal || lead.estimatedBudget,
        timeline: timelineVal || lead.timeline,
        manager: currentManager || lead.manager,
        levelData: {
          ...lead.levelData,
          level1Verified: true,
          level1CallDiscussion: callDiscussionVal || lead.levelData?.level1CallDiscussion,
          level1Notes: level1Notes || lead.levelData?.level1Notes,
          level1Rating: qualityRatingVal || lead.levelData?.level1Rating,
          level1RatingExplanation:
            lead.levelData?.level1RatingExplanation ||
            conversionAnalysisVal ||
            'Intake verified with client budget, timeline, and discovery notes.',
          level1CompletedBy: lead.levelData?.level1CompletedBy || currentUser?.name || 'Vinoth (Lead Manager)',
          level2AssignedTo: currentManager || lead.manager,
          level2ConversionProbability: conversionProbVal || lead.levelData?.level2ConversionProbability,
          level2ConversionRatio: conversionRatioVal || lead.levelData?.level2ConversionRatio,
          level2ConversionAnalysis: conversionAnalysisVal || lead.levelData?.level2ConversionAnalysis,
        },
      };

      downloadBRDDocument(mergedLead, format);
    } catch (err) {
      console.error('Failed to download BRD document:', err);
    } finally {
      setTimeout(() => setIsDownloadingBRD(false), 800);
    }
  };

  /**
   * LEVEL 2 -> LEVEL 3 ESCALATION HANDLER:
   * Sales Team member requests technical architecture review.
   */
  const handleEscalateToLevel3 = async () => {
    if (!lead) return;
    setIsEscalatingToTech(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/promote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLevel: 3,
          promotedBy: currentUser?.name || 'Sales Team',
          notes: 'Commercial discovery completed. Requesting technical scoping & system architecture review.',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.lead) {
          if (onLeadUpdated) onLeadUpdated(data.lead);
          setCurrentManager(data.lead.manager);
        }
      }
    } catch (err) {
      console.error('Error escalating to Level 3:', err);
    } finally {
      setIsEscalatingToTech(false);
    }
  };

  /**
   * LEVEL 3 COMPLETE HANDLER:
   * Technical Team architect saves feasibility & tech stack.
   */
  const handleSaveTechScoping = async () => {
    if (!lead) return;
    setIsSavingTechReview(true);
    try {
      const updatedLevelData = {
        ...(lead.levelData || {}),
        level3Feasibility: techFeasibility,
        level3EstimatedEffort: techEffort,
        level3TechStack: selectedTechStack,
        level3Notes: techNotes,
        level3Documents: techDocuments,
        level3CompletedAt: new Date().toISOString(),
        level3CompletedBy: currentUser?.name || 'Technical Architect',
      };

      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          levelData: updatedLevelData,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.lead && onLeadUpdated) {
          onLeadUpdated(data.lead);
        }
      }
    } catch (err) {
      console.error('Error saving technical review:', err);
    } finally {
      setIsSavingTechReview(false);
    }
  };

  const toggleTechTag = (tag: string) => {
    setSelectedTechStack((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const persistTechDocuments = async (nextDocs: TechnicalDocument[]) => {
    if (!lead) return;
    const updatedLevelData = {
      ...(lead.levelData || {}),
      level3Feasibility: techFeasibility,
      level3EstimatedEffort: techEffort,
      level3TechStack: selectedTechStack,
      level3Notes: techNotes,
      level3Documents: nextDocs,
    };

    const res = await fetch(`/api/leads/${lead.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ levelData: updatedLevelData }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.lead && onLeadUpdated) {
        onLeadUpdated(data.lead);
      }
    }
  };

  const handleTechDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !lead) return;

    setIsUploadingTechDoc(true);
    try {
      const newDocs: TechnicalDocument[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024) {
          alert(`"${file.name}" exceeds the 5 MB file limit.`);
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        newDocs.push({
          id: `tdoc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          dataUrl,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentUser?.name || 'Technical Team',
        });
      }

      if (newDocs.length > 0) {
        const nextDocs = [...techDocuments, ...newDocs];
        setTechDocuments(nextDocs);
        await persistTechDocuments(nextDocs);
      }
    } catch (err) {
      console.error('Error uploading technical document:', err);
      alert('Failed to upload technical document.');
    } finally {
      setIsUploadingTechDoc(false);
      e.target.value = '';
    }
  };

  const handleDeleteTechDoc = async (docId: string) => {
    const nextDocs = techDocuments.filter((d) => d.id !== docId);
    setTechDocuments(nextDocs);
    if (previewTechDoc?.id === docId) setPreviewTechDoc(null);
    try {
      await persistTechDocuments(nextDocs);
    } catch (err) {
      console.error('Error removing technical document:', err);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  /**
   * Dedicated provision to save Client Basic Information:
   * Customer Name, Company, Email, Mobile Number, Domain/Focus Area, Inquiry Message
   */
  const handleSaveClientInfo = async () => {
    if (!lead) return;
    setIsSavingClientInfo(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: customerName,
          company: companyName,
          email: emailVal,
          phone: phoneVal,
          focusArea: focusAreaVal,
          message: messageVal,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.lead && onLeadUpdated) {
          onLeadUpdated(data.lead);
        }
        setClientInfoSaveSuccess(true);
        setTimeout(() => setClientInfoSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to save client information:', err);
    } finally {
      setIsSavingClientInfo(false);
    }
  };

  /**
   * Dedicated provision to save Initial Client Call Intake & Discovery:
   * Budget, Verified Company, Expected Timeline, Detailed Call Discussion, Notes, Checklist
   */
  const handleSaveDiscoveryIntake = async () => {
    if (!lead) return;
    setIsSavingDiscovery(true);
    try {
      const updatedLevelData = {
        ...(lead.levelData || {}),
        level1Notes,
        level1CallDiscussion: callDiscussionVal,
        level1Verified: checkIdVerified && checkContactVerified && checkScopeDocumented,
        level1Rating: qualityRatingVal,
        level2ConversionProbability: conversionProbVal,
        level2ConversionRatio: conversionRatioVal,
      };

      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: companyName,
          estimatedBudget: budgetVal,
          timeline: timelineVal,
          levelData: updatedLevelData,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.lead && onLeadUpdated) {
          onLeadUpdated(data.lead);
        }
        setDiscoverySaveSuccess(true);
        setTimeout(() => setDiscoverySaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to save discovery intake:', err);
    } finally {
      setIsSavingDiscovery(false);
    }
  };

  /**
   * Save Level 2 Pre-Integration Team Evaluation & Go/No-Go Verdict
   */
  const handleSaveLevel2Evaluation = async () => {
    if (!lead) return;
    setIsSavingLevel2Eval(true);
    try {
      const updatedLevelData = {
        ...(lead.levelData || {}),
        ...level2Evaluation,
      };
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ levelData: updatedLevelData }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lead && onLeadUpdated) {
          onLeadUpdated(data.lead);
        }
        setLevel2EvalSaveSuccess(true);
        setTimeout(() => setLevel2EvalSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to save Level 2 team evaluation:', err);
    } finally {
      setIsSavingLevel2Eval(false);
    }
  };

  /**
   * Save all modified fields across all sections without closing the modal
   */
  const handleSaveAll = async () => {
    if (!lead) return;
    setIsSavingDone(true);
    try {
      const updatedLevelData = {
        ...(lead.levelData || {}),
        level1Notes,
        level1CallDiscussion: callDiscussionVal,
        level1Verified: checkIdVerified && checkContactVerified && checkScopeDocumented,
        level1Rating: qualityRatingVal,
        level2ConversionProbability: conversionProbVal,
        level2ConversionRatio: conversionRatioVal,
        ...level2Evaluation,
      };

      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: customerName,
          company: companyName,
          email: emailVal,
          phone: phoneVal,
          focusArea: focusAreaVal,
          message: messageVal,
          estimatedBudget: budgetVal,
          timeline: timelineVal,
          levelData: updatedLevelData,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.lead && onLeadUpdated) {
          onLeadUpdated(data.lead);
        }
      }

      if (currentStatus !== lead.status) {
        await onUpdateStatus(lead.id, currentStatus);
      }
      if (currentManager && currentManager !== lead.manager) {
        await onReassign(lead.id, currentManager);
      }
      if (isEditingCall && callDate && callTime) {
        await handleSaveCall();
      }

      setClientInfoSaveSuccess(true);
      setDiscoverySaveSuccess(true);
      setTimeout(() => {
        setClientInfoSaveSuccess(false);
        setDiscoverySaveSuccess(false);
      }, 3000);
    } catch (err) {
      console.error('Failed to save all lead details:', err);
    } finally {
      setIsSavingDone(false);
    }
  };

  // Done button commits any staged status / manager / client changes and closes modal
  const handleDone = async () => {
    if (!lead) {
      onClose();
      return;
    }

    await handleSaveAll();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200/80 animate-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-base shadow-xs">
              {lead.customer.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  {lead.customer}
                  <span className="text-xs font-normal text-slate-500">at</span>
                  <span className="text-xs font-semibold text-slate-700">{lead.company}</span>
                </h2>
                {/* Level Badge in Header */}
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${
                    currentWorkflowLevel === 1
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : currentWorkflowLevel === 2
                      ? 'bg-blue-100 text-blue-800 border border-blue-300'
                      : 'bg-purple-100 text-purple-800 border border-purple-300'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  {currentWorkflowLevel === 1
                    ? 'Level 1 • Lead Manager'
                    : currentWorkflowLevel === 2
                    ? 'Level 2 • Sales Team'
                    : 'Level 3 • Technical Team'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span>Created {lead.created}</span>
                <span>•</span>
                <span className="text-orange-600 font-medium">Source: {lead.source}</span>
                <span>•</span>
                <span>Owner: <strong className="text-slate-700">{lead.manager}</strong></span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {currentWorkflowLevel >= 2 && (
              <button
                type="button"
                onClick={() => handleDownloadBRD('doc')}
                disabled={isDownloadingBRD}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#ff6937] hover:bg-[#ea580c] active:scale-95 text-white shadow-xs transition-all"
                title="Download Business Requirement Document (Word .doc)"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingBRD ? 'Downloading...' : 'Download BRD'}</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto flex flex-col">
          {/* ======================================================== */}
          {/* TAB-BASED WORKFLOW LEVEL SELECTOR                         */}
          {/* ======================================================== */}
          <div className="flex items-center border-b border-slate-200 gap-0 px-6 bg-white sticky top-0 z-10">
            {/* Level 1 Tab */}
            <button
              type="button"
              onClick={() => setActiveLevel(1)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-px ${
                activeLevel === 1
                  ? 'text-amber-700 border-amber-500 bg-amber-50/60'
                  : 'text-slate-500 border-transparent hover:text-amber-600 hover:bg-amber-50/30'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                currentWorkflowLevel > 1
                  ? 'bg-emerald-100 text-emerald-700'
                  : activeLevel === 1
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}>
                {currentWorkflowLevel > 1 ? '✓' : '1'}
              </span>
              <div className="text-left">
                <div className="leading-tight">Lead Manager</div>
                <div className="text-[9px] font-medium text-slate-400">Intake & Verification</div>
              </div>
            </button>

            {/* Level 2 Tab */}
            <button
              type="button"
              onClick={() => currentWorkflowLevel >= 2 && setActiveLevel(2)}
              disabled={currentWorkflowLevel < 2}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-px ${
                currentWorkflowLevel < 2
                  ? 'text-slate-300 border-transparent cursor-not-allowed opacity-50'
                  : activeLevel === 2
                  ? 'text-blue-700 border-blue-500 bg-blue-50/60'
                  : 'text-slate-500 border-transparent hover:text-blue-600 hover:bg-blue-50/30'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                currentWorkflowLevel < 2
                  ? 'bg-slate-100 text-slate-300'
                  : currentWorkflowLevel > 2
                  ? 'bg-emerald-100 text-emerald-700'
                  : activeLevel === 2
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}>
                {currentWorkflowLevel > 2 ? '✓' : '2'}
              </span>
              <div className="text-left">
                <div className="leading-tight">Sales Team</div>
                <div className="text-[9px] font-medium text-slate-400">{currentWorkflowLevel < 2 ? 'Locked' : 'Gemini AI Match'}</div>
              </div>
              {currentWorkflowLevel < 2 && (
                <span className="text-[8px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">🔒</span>
              )}
            </button>

            {/* Level 3 Tab */}
            <button
              type="button"
              onClick={() => currentWorkflowLevel >= 3 && setActiveLevel(3)}
              disabled={currentWorkflowLevel < 3}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-px ${
                currentWorkflowLevel < 3
                  ? 'text-slate-300 border-transparent cursor-not-allowed opacity-50'
                  : activeLevel === 3
                  ? 'text-purple-700 border-purple-500 bg-purple-50/60'
                  : 'text-slate-500 border-transparent hover:text-purple-600 hover:bg-purple-50/30'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                currentWorkflowLevel < 3
                  ? 'bg-slate-100 text-slate-300'
                  : currentWorkflowLevel === 3 && lead.levelData?.level3CompletedAt
                  ? 'bg-emerald-100 text-emerald-700'
                  : activeLevel === 3
                  ? 'bg-purple-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}>
                {currentWorkflowLevel === 3 && lead.levelData?.level3CompletedAt ? '✓' : '3'}
              </span>
              <div className="text-left">
                <div className="leading-tight">Tech Team</div>
                <div className="text-[9px] font-medium text-slate-400">{currentWorkflowLevel < 3 ? 'Locked' : 'Architecture'}</div>
              </div>
              {currentWorkflowLevel < 3 && (
                <span className="text-[8px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">🔒</span>
              )}
            </button>

            {/* Current Level Indicator (small) */}
            <div className="ml-auto flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                currentWorkflowLevel === 1
                  ? 'bg-amber-500'
                  : currentWorkflowLevel === 2
                  ? 'bg-blue-500'
                  : 'bg-purple-500'
              }`} />
              <span className="text-[10px] font-semibold text-slate-400">
                Active: L{currentWorkflowLevel}
              </span>
            </div>
          </div>

          {/* Tab Content Area */}
          <div className="p-6 space-y-5">

          {/* ======================================================== */}
          {/* LEVEL 1: LEAD MANAGER INTAKE & BASIC INFORMATION          */}
          {/* ======================================================== */}
          {activeLevel === 1 && (
          <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/50 to-orange-50/30 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-500 text-white rounded-lg shadow-2xs">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                    Level 1: Client Basic Information & Intake Verification
                  </h3>
                  <p className="text-[11px] text-amber-800/80">
                    Lead Manager captures and validates basic client details before submitting to Sales
                  </p>
                </div>
              </div>

              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  currentWorkflowLevel === 1
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}
              >
                {currentWorkflowLevel === 1 ? 'Under Intake Review' : 'Verified by Lead Manager'}
              </span>
            </div>

            {/* Client Basic Info Grid */}
            <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 shadow-2xs space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-amber-900 block mb-1 flex items-center gap-1">
                    <Building className="w-3 h-3 text-amber-600" />
                    <span>Company Name *</span>
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Corp / Enterprise Global"
                    className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-amber-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Email ID *
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="email"
                      value={emailVal}
                      onChange={(e) => setEmailVal(e.target.value)}
                      className="w-full pl-8 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg pr-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Mobile Number *
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCallModalPlatform('twilio')}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2 py-0.5 rounded border border-rose-200 transition-all active:scale-95 cursor-pointer shadow-2xs"
                        title="Click-to-Call via Twilio"
                      >
                        <Phone className="w-2.5 h-2.5" />
                        <span>Twilio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCallModalPlatform('gmeet')}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 transition-all active:scale-95 cursor-pointer shadow-2xs"
                        title="Open Google Meet call details"
                      >
                        <Video className="w-2.5 h-2.5" />
                        <span>GMeet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCallModalPlatform('teams')}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded border border-indigo-200 transition-all active:scale-95 cursor-pointer shadow-2xs"
                        title="Open Microsoft Teams call details"
                      >
                        <PhoneCall className="w-2.5 h-2.5" />
                        <span>Teams</span>
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={phoneVal}
                      onChange={(e) => setPhoneVal(e.target.value)}
                      className="w-full pl-8 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg pr-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Primary Domain / Focus Area
                  </label>
                  <input
                    type="text"
                    value={focusAreaVal}
                    onChange={(e) => setFocusAreaVal(e.target.value)}
                    placeholder="e.g. Cloud Modernization, AI Solutions, Web Portal"
                    className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Client Initial Inquiry Message
                  </label>
                  <input
                    type="text"
                    value={messageVal}
                    onChange={(e) => setMessageVal(e.target.value)}
                    placeholder="Client project scope details..."
                    className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                  />
                </div>

                {/* Dedicated Provision: Save Client Information Button */}
                <div className="sm:col-span-2 pt-2.5 mt-1 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-[11px]">
                    {clientInfoSaveSuccess ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 animate-in fade-in">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Client Information Saved to Database!</span>
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[10px]">
                        Persists Customer Name, Company, Email, Mobile & Focus Area directly to CRM database.
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveClientInfo}
                    disabled={isSavingClientInfo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
                    title="Save client basic details to database"
                  >
                    {isSavingClientInfo ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Save Client Information</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* 2. LEVEL 1 LEAD MANAGER VERIFICATION & INITIAL CLIENT CALL SECTION (from User Screenshot media_1794482124051_516ea62e.png) */}
            <div className="bg-white p-3.5 rounded-xl border border-amber-300 shadow-2xs space-y-3.5">
              {/* Verification Checklist */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Level 1 Lead Manager Verification Checklist:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkIdVerified}
                      onChange={(e) => setCheckIdVerified(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Client & Company Verified</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkContactVerified}
                      onChange={(e) => setCheckContactVerified(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Email & Phone Validated</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkScopeDocumented}
                      onChange={(e) => setCheckScopeDocumented(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Scope & Budget Documented</span>
                  </label>
                </div>
              </div>

              {/* Lead Manager Initial Client Call Discovery Inputs */}
              <div className="pt-3 border-t border-amber-200/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <PhoneCall className="w-4 h-4 text-[#ff6937]" />
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-950 block">
                        Initial Client Call Intake & Discovery (Lead Manager)
                      </span>
                      <span className="text-[10px] text-amber-800/80">
                        Lead Manager enters these 4 details gathered from initial client call. AI rating is based on this information only.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCallModalPlatform('twilio')}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer"
                      title="Click-to-Call via Twilio"
                    >
                      <Phone className="w-3.5 h-3.5 text-rose-100" />
                      <span>Twilio Call</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCallModalPlatform('gmeet')}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer"
                      title="Open Google Meet call details"
                    >
                      <Video className="w-3.5 h-3.5 text-emerald-100" />
                      <span>Google Meet</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCallModalPlatform('teams')}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer"
                      title="Open Microsoft Teams call details"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-indigo-100" />
                      <span>Teams</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAutoFillerOpen(!isAutoFillerOpen)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer"
                      title="Paste discovery call transcript to auto-fill all 4 inputs"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-100 animate-pulse" />
                      <span>{isAutoFillerOpen ? 'Hide Transcript Assistant' : '✨ AI Transcript Auto-Filler'}</span>
                    </button>
                  </div>
                </div>

                {/* AI Call Transcript Auto-Filler Drawer */}
                {isAutoFillerOpen && (
                  <div className="p-3.5 bg-gradient-to-br from-amber-50 via-orange-50/60 to-white rounded-xl border-2 border-orange-300 shadow-sm space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-1 bg-orange-500 text-white rounded-md">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">
                            AI Call Transcript & Meeting Notes Auto-Filler
                          </h4>
                          <p className="text-[10px] text-slate-500">
                            Paste discovery call transcripts, Zoom/Teams notes, or meeting minutes. Gemini AI will extract Budget, Company, Timeline, Discussion, and Hand-off Notes in 1-click.
                          </p>
                        </div>
                      </div>
                      <span className="text-[9px] font-bold text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full border border-orange-200">
                        Gemini AI Parser
                      </span>
                    </div>

                    {/* Upload Teams Transcript File (.docx, .doc, .vtt, .txt) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white/90 border border-dashed border-orange-300 rounded-lg px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UploadCloud className="w-4 h-4 text-orange-500 shrink-0" />
                        <div className="text-[11px] text-slate-700 truncate">
                          {uploadedTranscriptName ? (
                            <span className="font-semibold text-emerald-700">
                              ✓ Loaded: {uploadedTranscriptName}
                            </span>
                          ) : (
                            <span>
                              Upload Microsoft Teams transcript (<strong>.docx</strong>, <strong>.doc</strong>, <strong>.vtt</strong>, <strong>.txt</strong>)
                            </span>
                          )}
                        </div>
                      </div>
                      <input
                        ref={transcriptFileInputRef}
                        type="file"
                        accept=".docx,.doc,.vtt,.srt,.txt"
                        onChange={handleTranscriptFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => transcriptFileInputRef.current?.click()}
                        disabled={isParsingTranscriptFile || isExtractingTranscript}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-orange-100 hover:bg-orange-200 text-orange-800 border border-orange-300 rounded-md text-[11px] font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {isParsingTranscriptFile ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>Reading File...</span>
                          </>
                        ) : (
                          <>
                            <UploadCloud className="w-3 h-3" />
                            <span>Upload Transcript Doc</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Textarea for transcript */}
                    <textarea
                      rows={3}
                      value={transcriptInput}
                      onChange={(e) => setTranscriptInput(e.target.value)}
                      placeholder="Paste raw call transcript, meeting notes, or client dialogue here... (e.g. Spoke with Sarah at TechCorp. Budget discussed is ₹60 Lakhs, target launch in 45 days. Seeking Python AWS cloud migration...)"
                      className="w-full text-xs text-slate-800 bg-white border border-amber-300 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-orange-500 font-sans leading-relaxed"
                    />

                    {/* Quick 1-Click Samples for Testing */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="text-slate-500 font-medium mr-1">1-Click Test Transcripts:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const sample = "Discovery call with Sarah, VP of Engineering at TechGlobal Inc. They have an allocated budget of ₹60 Lakhs to ₹75 Lakhs. Expected timeline is immediate (< 30 days) to resolve severe on-premise server downtime. Primary requirement: Python FastAPI backend migration to AWS ECS with microservices and PostgreSQL.";
                          setTranscriptInput(sample);
                          handleExtractTranscript(sample);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-orange-50 text-slate-700 hover:text-orange-700 rounded border border-slate-200 transition-colors font-medium cursor-pointer"
                      >
                        ⚡ Cloud Migration (₹60L-₹75L, &lt;30d)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const sample = "Meeting with Mark, CTO at Apex FinTech Solutions. Budget is confirmed at ₹1.2 Crore for a cross-platform mobile application (iOS and Android using Flutter) with biometric security and Razorpay payment gateway. Target launch is Q3 (1 - 3 months). Client requested initial commercial proposal.";
                          setTranscriptInput(sample);
                          handleExtractTranscript(sample);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-orange-50 text-slate-700 hover:text-orange-700 rounded border border-slate-200 transition-colors font-medium cursor-pointer"
                      >
                        ⚡ FinTech App (₹1.2 Cr, 1-3m)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const sample = "Initial scoping call with Elena, Product Lead at Horizon Logistics. Budget is ₹35 Lakhs with tentative go-live in 3 - 6 months. Seeking AI document extraction and OCR pipeline to automate freight bill processing. Client needs discovery with technical architect.";
                          setTranscriptInput(sample);
                          handleExtractTranscript(sample);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-orange-50 text-slate-700 hover:text-orange-700 rounded border border-slate-200 transition-colors font-medium cursor-pointer"
                      >
                        ⚡ AI Logistics (₹35L, 3-6m)
                      </button>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setTranscriptInput('')}
                        className="text-[10px] text-slate-400 hover:text-slate-600 underline cursor-pointer"
                      >
                        Clear Text
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExtractTranscript()}
                        disabled={isExtractingTranscript || !transcriptInput.trim()}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#ff6937] hover:bg-[#ea580c] disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                      >
                        {isExtractingTranscript ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Gemini AI Extracting & Auto-Filling...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Extract & Auto-Fill All 4 Fields</span>
                          </>
                        )}
                      </button>
                    </div>

                    {transcriptExtractSuccess && (
                      <div className="p-2 bg-emerald-100 border border-emerald-300 text-emerald-900 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 animate-in fade-in duration-150">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{transcriptExtractSuccess}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-amber-50/40 p-3 rounded-xl border border-amber-200">
                  {/* 1. Client Budget (Indian Rupee INR Conversion) */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-amber-950 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <span className="w-3.5 h-3.5 text-emerald-700 font-extrabold flex items-center justify-center text-xs">₹</span>
                        <span>1. Client Budget (INR) *</span>
                      </span>
                      <span className="text-[9px] font-semibold text-slate-400">Target Range</span>
                    </label>
                    <div className="relative">
                      <span className="w-3.5 h-3.5 text-slate-400 font-bold absolute left-2.5 top-1.5 flex items-center justify-center text-xs">₹</span>
                      <input
                        type="text"
                        value={budgetVal}
                        onChange={(e) => setBudgetVal(e.target.value)}
                        placeholder="Enter verified client budget in INR (e.g. ₹25 Lakhs - ₹40 Lakhs or ₹1.5 Cr)"
                        className="w-full pl-8 text-xs font-semibold text-slate-800 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {['< ₹10 Lakhs', '₹10L - ₹25L', '₹25L - ₹50L', '₹50L - ₹1 Cr', '₹1 Cr+'].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setBudgetVal(b)}
                          className={`text-[9px] px-1.5 py-0.5 rounded font-medium border transition-colors ${
                            budgetVal === b
                              ? 'bg-amber-500 text-white border-amber-500 font-bold'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-100 hover:text-amber-800'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Company Name */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-amber-950 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Building className="w-3.5 h-3.5 text-blue-600" />
                        <span>2. Company Name *</span>
                      </span>
                      <span className="text-[9px] font-semibold text-slate-400">Verified Client Company</span>
                    </label>
                    <div className="relative">
                      <Building className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Enter verified company name from call"
                        className="w-full pl-8 text-xs font-semibold text-slate-800 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                      />
                    </div>
                  </div>

                  {/* 3. Expected Timeline */}
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-amber-950 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        <span>3. Expected Timeline *</span>
                      </span>
                      <span className="text-[9px] font-semibold text-slate-400">Target Go-Live Schedule</span>
                    </label>
                    <div className="relative">
                      <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={timelineVal}
                        onChange={(e) => setTimelineVal(e.target.value)}
                        placeholder="Enter expected timeline from call (e.g. Immediate / 2 Months)"
                        className="w-full pl-8 text-xs font-semibold text-slate-800 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {['Immediate (< 30 Days)', '1 - 3 Months', '3 - 6 Months', 'Flexible'].map((tl) => (
                        <button
                          key={tl}
                          type="button"
                          onClick={() => setTimelineVal(tl)}
                          className={`text-[9px] px-1.5 py-0.5 rounded font-medium border transition-colors ${
                            timelineVal === tl
                              ? 'bg-blue-600 text-white border-blue-600 font-bold'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700'
                          }`}
                        >
                          {tl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4. Detail Call Discussion Textarea */}
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#ff6937]" />
                        <span>4. Detail Call Discussion Textarea * (Lead Manager Notes)</span>
                      </label>
                      <span className="text-[10px] text-amber-700 font-medium">
                        AI evaluates this call discussion to rate the Lead Manager
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      value={callDiscussionVal}
                      onChange={(e) => setCallDiscussionVal(e.target.value)}
                      placeholder="Enter detailed notes from initial client call: client problem statement, current systems, decision makers, budget confirmation, timeline urgency, readiness for sales demo..."
                      className="w-full text-xs text-slate-800 bg-white border border-amber-300 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-orange-400 leading-relaxed placeholder:text-slate-400"
                    />
                  </div>

                  {/* Hand-off notes for sales team */}
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Lead Manager Hand-off Notes for Sales Team
                    </label>
                    <input
                      type="text"
                      value={level1Notes}
                      onChange={(e) => setLevel1Notes(e.target.value)}
                      placeholder="Add notes for the sales specialist (e.g. client prefers morning calls, budget confirmed)..."
                      className="w-full text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    />
                  </div>

                  {/* Dedicated Provision: Save Discovery Intake Details Button */}
                  <div className="sm:col-span-2 pt-2.5 mt-1 border-t border-amber-200/80 flex items-center justify-between gap-2">
                    <div className="text-[11px]">
                      {discoverySaveSuccess ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800 font-bold bg-emerald-100 px-2.5 py-1 rounded-md border border-emerald-300 animate-in fade-in">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Discovery Call Details Saved to Database!</span>
                        </span>
                      ) : (
                        <span className="text-amber-900/80 text-[10px]">
                          Saves Budget, Company, Timeline, and Call Discussion notes.
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveDiscoveryIntake}
                      disabled={isSavingDiscovery}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
                      title="Save client intake and call discovery details to database"
                    >
                      {isSavingDiscovery ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5 text-amber-100" />
                          <span>Save Discovery Intake</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* AI QUALITY RATING (OUT OF 10) & CONVERSION RATIO CARD */}
            <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-blue-500/10 border border-amber-300/80 rounded-xl p-3.5 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-amber-500 text-white rounded-lg shadow-2xs">
                    <Star className="w-4 h-4 fill-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                        AI Rating for Lead Manager Intake:
                      </span>
                      <span className="text-sm font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                        {qualityRatingVal.toFixed(1)} / 10
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200">
                        {qualityTierVal}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Evaluated ONLY based on Lead Manager's initial call inputs: Budget, Company, Timeline & Call Discussion
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleEvaluateQuality}
                  disabled={isEvaluatingQuality}
                  className="px-2.5 py-1 text-xs font-bold text-amber-900 bg-white border border-amber-300 hover:bg-amber-50 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs disabled:opacity-60 cursor-pointer"
                  title="Re-calculate AI quality rating and Level 2 conversion probability"
                >
                  {isEvaluatingQuality ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin text-amber-600" />
                      <span>Evaluating Quality...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-amber-600" />
                      <span>{hasEvaluatedCall && qualityRatingVal > 0 ? "✨ Re-Calculate Rating" : "✨ Generate AI Rating from Call"}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quality Breakdown Bars & Conversion Probability */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Breakdown Meters */}
                <div className="space-y-1.5 bg-white/80 p-2.5 rounded-lg border border-amber-200/60 text-[11px]">
                  <div className="font-bold text-slate-700 text-[10px] uppercase tracking-wide mb-1 flex items-center justify-between">
                    <span>Quality Scoring Breakdown:</span>
                    <span className="text-amber-700 font-extrabold">{qualityRatingVal.toFixed(1)} / 10</span>
                  </div>
                  <div className="space-y-1 text-[10px]">
                    <div className="flex justify-between text-slate-600">
                      <span>Client Budget Feasibility (30%):</span>
                      <strong className="text-slate-800">{ratingBreakdownVal.budgetScore}/10</strong>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-1.5 rounded-full"
                        style={{ width: `${ratingBreakdownVal.budgetScore * 10}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-slate-600 pt-0.5">
                      <span>Expected Timeline Urgency (20%):</span>
                      <strong className="text-slate-800">{ratingBreakdownVal.timelineScore}/10</strong>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-500 h-1.5 rounded-full"
                        style={{ width: `${ratingBreakdownVal.timelineScore * 10}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-slate-600 pt-0.5">
                      <span>Call Discussion Depth & Readiness (35%):</span>
                      <strong className="text-slate-800">{ratingBreakdownVal.discussionScore}/10</strong>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-amber-500 h-1.5 rounded-full"
                        style={{ width: `${ratingBreakdownVal.discussionScore * 10}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-slate-600 pt-0.5">
                      <span>Company Profile & Decision Authority (15%):</span>
                      <strong className="text-slate-800">{ratingBreakdownVal.companyScore}/10</strong>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-purple-500 h-1.5 rounded-full"
                        style={{ width: `${ratingBreakdownVal.companyScore * 10}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Level 2 Conversion Probability Metric */}
                <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200/60 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                      <span className="flex items-center gap-1 text-blue-900">
                        <Target className="w-3.5 h-3.5 text-blue-600" />
                        <span>Level 2 Conversion Probability:</span>
                      </span>
                      <span className="text-emerald-700 font-extrabold text-xs">
                        {conversionProbVal}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                      <span>Predicted Conversion Ratio:</span>
                      <strong className="text-slate-900 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        {conversionRatioVal}
                      </strong>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5 mt-2 overflow-hidden border border-slate-200">
                      <div
                        className="bg-gradient-to-r from-amber-400 via-emerald-500 to-emerald-600 h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${conversionProbVal}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-600 italic bg-slate-50 p-1.5 rounded border border-slate-100 leading-tight">
                    {conversionAnalysisVal
                      ? conversionAnalysisVal
                      : conversionProbVal > 0
                      ? `Estimated conversion probability of ${conversionProbVal}% based on ${
                          budgetVal ? `budget of ${budgetVal}` : 'captured scope'
                        } and ${timelineVal ? `${timelineVal} timeline` : 'discovery details'}.`
                      : "Pending call discovery evaluation. Enter client call details and click 'Generate AI Rating from Call' to calculate dynamic scores."}
                  </div>
                </div>
              </div>

              {evalSuccessMessage && (
                <div className="p-2 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-lg text-[11px] font-semibold flex items-center gap-2 animate-in fade-in duration-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{evalSuccessMessage}</span>
                </div>
              )}
            </div>



            {/* ======================================================== */}
            {/* SUBMIT TO LEVEL 2 (SALES TEAM) VIA GEMINI AI             */}
            {/* ======================================================== */}
            {currentWorkflowLevel === 1 && (
              <div className="p-3.5 bg-gradient-to-r from-blue-900 to-indigo-950 text-white rounded-xl shadow-md border border-blue-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
                    <span>Gemini AI Intelligent Level 2 Routing</span>
                  </div>
                  <p className="text-[11px] text-blue-100 max-w-md">
                    Gemini AI evaluates the 4 client inputs (Budget: <strong>{budgetVal}</strong>, Company: <strong>{companyName}</strong>, Timeline: <strong>{timelineVal}</strong>, Call Notes) to assign the best Level 2 Sales specialist with an estimated <strong>{conversionProbVal}% conversion ratio ({conversionRatioVal})</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handlePromoteToLevel2}
                  disabled={isPromotingToLevel2}
                  className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-lg text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 shrink-0 disabled:opacity-60 cursor-pointer"
                >
                  {isPromotingToLevel2 ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Gemini AI Assigning Sales Specialist...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit to Level 2 Sales • {conversionProbVal}% Conv. Ratio</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Promotion Confirmation Result Banner */}
            {level2PromotionResult && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-xl space-y-2 animate-in zoom-in-95 duration-200">
                <div className="flex items-center gap-2 font-bold text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Successfully Promoted to Level 2 (Sales Team)!</span>
                  <span className="text-[10px] px-2 py-0.5 bg-emerald-200/80 rounded-full font-bold ml-auto">
                    {level2PromotionResult.confidence}% AI Match
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900">
                  <span>Assigned Sales Owner: <strong>{level2PromotionResult.assignedTo}</strong></span>
                  <span>•</span>
                  <span>Quality Score: <strong>{level2PromotionResult.qualityScore || qualityRatingVal}/10</strong></span>
                  <span>•</span>
                  <span>Conversion Likelihood: <strong>{level2PromotionResult.conversionProbability || conversionProbVal}% ({level2PromotionResult.conversionRatio || conversionRatioVal})</strong></span>
                </div>
                <div className="text-[11px] text-emerald-700 italic">
                  &quot;{level2PromotionResult.reason}&quot;
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80">
                  <span className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Level 1 Intake BRD compiled with verified budget & discussion notes</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadBRD('doc')}
                      disabled={isDownloadingBRD}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isDownloadingBRD ? 'Generating...' : 'Download BRD (.doc)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBRD('pdf')}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded-lg text-xs font-semibold border border-emerald-300 transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          )}

          {/* ======================================================== */}
          {/* LEVEL 2: SALES TEAM DISCOVERY & QUALIFICATION             */}
          {/* ======================================================== */}
          {activeLevel === 2 && (
            <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/50 to-indigo-50/30 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-blue-600 text-white rounded-lg shadow-2xs">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-blue-950">
                        Level 2: Sales Team Qualification & Discovery
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-white text-blue-700 border border-blue-200 shadow-2xs">
                        {lead.aiInsights?.engine || 'Gemini AI Match'}
                      </span>
                    </div>
                    <p className="text-[11px] text-blue-800/80">
                      Assigned Sales specialist owns discovery calls, client meetings, and commercial scoping
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                    Owner: {lead.manager}
                  </span>
                </div>
              </div>

              {/* DOWNLOAD BRD DOCUMENT BANNER */}
              <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-xl p-3.5 border border-blue-700/80 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#ff6937]/20 text-[#ff6937] border border-[#ff6937]/30 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span>Business Requirement Document (BRD) Ready</span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        L1 Data Compiled
                      </span>
                    </div>
                    <p className="text-[11px] text-blue-200/90 mt-0.5">
                      Ready for Level 2 Sales discovery. Includes verified client budget ({budgetVal || lead.estimatedBudget || 'Target Range'}), timeline ({timelineVal || lead.timeline}), discussion notes & AI intake score ({Number(qualityRatingVal || lead.levelData?.level1Rating || 8.7).toFixed(1)}/10).
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownloadBRD('doc')}
                    disabled={isDownloadingBRD}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#ff6937] hover:bg-[#ea580c] active:scale-[0.98] text-white rounded-lg text-xs font-bold shadow-md transition-all cursor-pointer"
                    title="Download fully formatted BRD document in Microsoft Word (.doc) format"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isDownloadingBRD ? 'Generating...' : 'Download BRD (.doc)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadBRD('pdf')}
                    className="flex items-center justify-center gap-1 px-3 py-2 bg-white/10 hover:bg-white/20 active:scale-[0.98] text-white rounded-lg text-xs font-semibold border border-white/20 transition-all cursor-pointer"
                    title="Print or Save as PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>

              {/* LEVEL 2 CONVERSION PROBABILITY & RATIO BANNER */}
              <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-xl p-3.5 shadow-sm space-y-2 border border-blue-800/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                      Level 2 Conversion Probability Ratio:
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {lead.levelData?.level2ConversionProbability || conversionProbVal}% (Odds: {lead.levelData?.level2ConversionRatio || conversionRatioVal})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-amber-300 font-bold bg-amber-400/10 px-2 py-0.5 rounded-md border border-amber-400/20">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>L1 Quality Rating: {Number(lead.levelData?.level1Rating || qualityRatingVal).toFixed(1)} / 10</span>
                  </div>
                </div>

                <div className="w-full bg-blue-950/80 rounded-full h-2.5 overflow-hidden border border-blue-800">
                  <div
                    className="bg-gradient-to-r from-amber-400 via-emerald-400 to-emerald-500 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${lead.levelData?.level2ConversionProbability || conversionProbVal}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-blue-200/90 pt-0.5">
                  <span>Assigned based on Lead Manager Quality Metric & Technical Alignment</span>
                  <span>Conversion Ratio: <strong>{lead.levelData?.level2ConversionRatio || conversionRatioVal}</strong></span>
                </div>
              </div>

              {/* PRE-INTEGRATION TEAM EVALUATION & METRICS ACCORDION */}
              <Level2PreIntegrationAccordion
                lead={lead}
                budgetVal={budgetVal}
                timelineVal={timelineVal}
                callDiscussionVal={callDiscussionVal}
                qualityRatingVal={qualityRatingVal}
                ratingBreakdownVal={ratingBreakdownVal}
                evaluation={level2Evaluation}
                onChangeEvaluation={setLevel2Evaluation}
                onSaveEvaluation={handleSaveLevel2Evaluation}
                isSaving={isSavingLevel2Eval}
                saveSuccess={level2EvalSaveSuccess}
              />

              {/* LEVEL 1 HAND-OFF: CALL DISCUSSION & CLIENT BASIC METRICS */}
              <div className="bg-white rounded-xl p-3.5 border border-blue-200/90 shadow-2xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
                  <span className="flex items-center gap-1.5 text-blue-900">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                    <span>Level 1 Lead Intake Call Discussion Notes:</span>
                  </span>
                  <div className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                    <span>Budget: <strong className="text-slate-800">{lead.estimatedBudget || budgetVal}</strong></span>
                    <span>•</span>
                    <span>Timeline: <strong className="text-slate-800">{lead.timeline || timelineVal}</strong></span>
                    <span>•</span>
                    <span>Company: <strong className="text-slate-800">{lead.company || companyName}</strong></span>
                  </div>
                </div>
                <div className="text-xs text-slate-700 bg-blue-50/40 border border-blue-100 rounded-lg p-2.5 leading-relaxed italic">
                  &quot;{lead.levelData?.level1CallDiscussion || callDiscussionVal || lead.levelData?.level1Notes || lead.message || 'Call notes documented by Lead Manager during intake.'}&quot;
                </div>
              </div>

              {/* Gemini AI Assignment Explanation Box */}
              <div className="bg-white/95 rounded-xl p-3.5 border border-blue-200/80 shadow-2xs space-y-1.5">
                <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-blue-900">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Why Gemini AI Assigned This Sales Specialist:</span>
                  </span>
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                    {lead.aiInsights?.confidence || 92}% Match Score
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed font-normal">
                  {lead.aiInsights?.assignedReason ||
                    `Gemini AI assigned to ${lead.manager} based on matching requirements and domain specialty.`}
                </p>

                {/* Tags */}
                {lead.aiInsights?.tags && lead.aiInsights.tags.length > 0 && (
                  <div className="pt-1.5 flex flex-wrap gap-1.5 items-center">
                    <span className="text-[10px] font-medium text-slate-400 mr-1">Matched Capabilities:</span>
                    {lead.aiInsights.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-blue-50 text-blue-800 rounded-md text-[10px] font-semibold border border-blue-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Assigned Specialist Card & Reassign */}
              <div className="p-3 bg-white rounded-xl border border-blue-100 shadow-2xs flex items-center justify-between gap-3">
                {assignedManager ? (
                  <UserMetricHoverCard manager={assignedManager}>
                    <div className="flex items-center gap-3 cursor-pointer group/mgr hover:opacity-90">
                      {assignedManager.avatar && (
                        <img
                          src={assignedManager.avatar}
                          alt={assignedManager.name}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-blue-300 group-hover/mgr:ring-blue-500 transition-all"
                        />
                      )}
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{assignedManager.name}</span>
                          <span className="text-[9px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1 py-0.2 rounded">
                            Metrics ↗
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {assignedManager.role || 'Sales Team Specialist'} • {assignedManager.region || 'Global'}
                        </div>
                      </div>
                    </div>
                  </UserMetricHoverCard>
                ) : (
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {lead.manager}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Sales Team Specialist • Global
                      </div>
                    </div>
                  </div>
                )}

                {/* Manual Reassign dropdown (Admin only) */}
                {currentUser?.userRole === 'admin' && (
                  <select
                    value={currentManager || lead.manager}
                    onChange={(e) => setCurrentManager(e.target.value)}
                    className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                  >
                    {managers.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.roleLevel === 2 ? `💼 (L2) ${m.name}` : m.name} ({m.activeLeads}/{m.maxCapacity})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Action to Escalate to Level 3 (Technical Team) */}
              {currentWorkflowLevel === 2 && (
                <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-xl flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-purple-600" />
                      <span>Require Technical Scoping or Architecture Review?</span>
                    </div>
                    <p className="text-[11px] text-purple-800/80">
                      Escalate to Level 3 (Technical Team) for engineering feasibility, architectural blueprint, and effort estimates.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleEscalateToLevel3}
                    disabled={isEscalatingToTech}
                    className="px-3.5 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 shrink-0 disabled:opacity-60 cursor-pointer"
                  >
                    {isEscalatingToTech ? (
                      <>
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        <span>Escalating...</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="w-3 h-3" />
                        <span>Escalate to Level 3 (Tech Team)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* LEVEL 3: TECHNICAL TEAM ARCHITECTURE & SCOPING            */}
          {/* ======================================================== */}
          {activeLevel === 3 && (
            <div className="rounded-xl border border-purple-200 bg-gradient-to-br from-purple-50/50 to-indigo-50/30 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-purple-600 text-white rounded-lg shadow-2xs">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-purple-950">
                      Level 3: Technical Team Architecture & Feasibility Scoping
                    </h3>
                    <p className="text-[11px] text-purple-800/80">
                      Technical architect evaluates tech stack, feasibility, and implementation effort
                    </p>
                  </div>
                </div>

                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-300">
                  Architect: {lead.manager}
                </span>
              </div>

              {/* Feasibility & Effort Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white p-3.5 rounded-xl border border-purple-200/80 shadow-2xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Technical Feasibility Assessment
                  </label>
                  <select
                    value={techFeasibility}
                    onChange={(e: any) => setTechFeasibility(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-400"
                  >
                    <option value="Feasible">✓ Feasible (Standard Architecture)</option>
                    <option value="Feasible with Constraints">⚠️ Feasible with Constraints (Cloud Setup)</option>
                    <option value="Needs Discovery">🔍 Needs In-Depth Technical POC</option>
                    <option value="Complex / High Effort">⚡ Complex / High Effort Enterprise System</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Estimated Implementation Effort
                  </label>
                  <select
                    value={techEffort}
                    onChange={(e) => setTechEffort(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-400"
                  >
                    <option value="1-2 Weeks">1 - 2 Weeks (Rapid Prototype)</option>
                    <option value="2-4 Weeks">2 - 4 Weeks (MVP Release)</option>
                    <option value="4-8 Weeks">4 - 8 Weeks (Standard Project)</option>
                    <option value="2-3 Months">2 - 3 Months (Enterprise Production)</option>
                    <option value="3-6 Months">3 - 6 Months (Multi-Phase System)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Recommended Technology Stack
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {TECH_STACK_OPTIONS.map((tag) => {
                      const isSelected = selectedTechStack.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTechTag(tag)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-all ${
                            isSelected
                              ? 'bg-purple-600 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                          }`}
                        >
                          {isSelected ? `✓ ${tag}` : `+ ${tag}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Technical Architecture & Scoping Notes
                  </label>
                  <textarea
                    rows={2}
                    value={techNotes}
                    onChange={(e) => setTechNotes(e.target.value)}
                    placeholder="Enter architecture blueprint recommendations, API guidelines, database choice..."
                    className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-1 focus:ring-purple-400"
                  />
                </div>

                {/* Technical Documents Upload & Viewer */}
                <div className="sm:col-span-2 pt-2 border-t border-purple-100 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-purple-900 block">
                        Technical Architecture Documents
                      </label>
                      <span className="text-[10px] text-slate-500">
                        Upload specs, architecture diagrams, PDFs, or Word docs (max 5 MB each)
                      </span>
                    </div>
                    <input
                      ref={techDocInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,.xlsx,.csv,.pptx"
                      onChange={handleTechDocUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => techDocInputRef.current?.click()}
                      disabled={isUploadingTechDoc}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-800 border border-purple-300 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isUploadingTechDoc ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>Upload Technical Doc</span>
                        </>
                      )}
                    </button>
                  </div>

                  {techDocuments.length === 0 ? (
                    <div className="text-[11px] text-slate-400 bg-slate-50/80 border border-dashed border-slate-200 rounded-lg px-3 py-3 text-center">
                      No technical documents uploaded yet.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {techDocuments.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 bg-purple-50/50 border border-purple-200/80 rounded-lg px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-purple-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 truncate">
                                {doc.name}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {formatFileSize(doc.size)} • {doc.uploadedBy || 'Tech Team'} •{' '}
                                {new Date(doc.uploadedAt).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewTechDoc(doc)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-purple-700 bg-white hover:bg-purple-100 border border-purple-200 rounded-md transition-colors cursor-pointer"
                              title="View document"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View</span>
                            </button>
                            <a
                              href={doc.dataUrl}
                              download={doc.name}
                              className="p-1.5 text-slate-500 hover:text-purple-700 hover:bg-white rounded-md transition-colors"
                              title="Download document"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteTechDoc(doc.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              title="Remove document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-purple-900 font-medium">
                  {lead.levelData?.level3CompletedAt
                    ? `Scoping completed on ${new Date(lead.levelData.level3CompletedAt).toLocaleDateString()}`
                    : 'Pending technical approval'}
                </span>

                <button
                  type="button"
                  onClick={handleSaveTechScoping}
                  disabled={isSavingTechReview}
                  className="px-4 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {isSavingTechReview ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>Saving Review...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Technical Architecture Review</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* CALL SCHEDULE & CONTACT TOUCHPOINT SECTION               */}
          {/* ======================================================== */}
          <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50/70 to-orange-50/30 p-4 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-[#ff6937] text-white rounded-lg shadow-2xs">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Discovery Call & Client Meetings
                    </h3>
                    {scheduledCall ? (
                      <>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${
                            scheduledCall.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-orange-50 text-orange-700 border-orange-200'
                          }`}
                        >
                          {scheduledCall.status === 'Completed' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Completed</span>
                            </>
                          ) : (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                              <span>Scheduled</span>
                            </>
                          )}
                        </span>
                        {scheduledCall.status !== 'Completed' &&
                          scheduledCall.status !== 'Cancelled' && (
                            isWithinReminderWindow(scheduledCall, 30) ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300 animate-pulse">
                                ⏰ Starting in {getMinutesUntilCall(scheduledCall)} min
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                🔔 30m reminder set
                              </span>
                            )
                          )}
                      </>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-400">
                        No call booked • 30m reminder auto-enabled
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Set preferred date and time to contact {lead.customer}
                  </p>
                </div>
              </div>

              {scheduledCall && !isEditingCall && (
                <button
                  type="button"
                  onClick={() => setIsEditingCall(true)}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-orange-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg hover:border-orange-300 transition-colors shadow-2xs"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Reschedule</span>
                </button>
              )}
            </div>

            {/* Display Active Scheduled Call Card */}
            {scheduledCall && !isEditingCall ? (
              <div className="bg-white rounded-xl p-4 border border-slate-200/90 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100 flex flex-col items-center justify-center text-[#ff6937] font-bold">
                      <span className="text-[10px] uppercase tracking-wider leading-none text-orange-500 font-extrabold">
                        {formatMonth(scheduledCall.date)}
                      </span>
                      <span className="text-lg leading-none mt-0.5 font-extrabold text-slate-900">
                        {formatDay(scheduledCall.date)}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {formatDisplayDate(scheduledCall.date)}
                        </span>
                        <span className="text-xs font-extrabold text-[#ff6937] bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200">
                          {formatDisplayTime(scheduledCall.time)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1 font-medium text-slate-700">
                          {scheduledCall.type === 'Google Meet' && (
                            <Video className="w-3.5 h-3.5 text-blue-500" />
                          )}
                          {scheduledCall.type === 'Zoom' && (
                            <Video className="w-3.5 h-3.5 text-blue-600" />
                          )}
                          {scheduledCall.type === 'Teams' && (
                            <Video className="w-3.5 h-3.5 text-indigo-500" />
                          )}
                          {(!scheduledCall.type || scheduledCall.type === 'Phone') && (
                            <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                          <span>{scheduledCall.type || 'Phone Call'}</span>
                        </span>
                        <span>•</span>
                        <span className="text-slate-500 truncate">
                          Assigned: <strong className="font-semibold text-slate-700">{lead.manager}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleCallComplete}
                      disabled={isSavingCall}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-2xs ${
                        scheduledCall.status === 'Completed'
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {scheduledCall.status === 'Completed'
                          ? 'Mark Incomplete'
                          : 'Mark Completed'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelCall}
                      disabled={isSavingCall}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Cancel Call"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {scheduledCall.notes && (
                  <div className="text-xs bg-slate-50 border border-slate-100 p-2.5 rounded-lg text-slate-600">
                    <span className="font-semibold text-slate-700">Meeting Notes: </span>
                    {scheduledCall.notes}
                  </div>
                )}
              </div>
            ) : null}

            {/* Editing / Creating Call Schedule Form */}
            {(!scheduledCall || isEditingCall) && (
              <div className="bg-white rounded-xl p-4 border border-orange-200/90 shadow-2xs space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Call Date
                    </label>
                    <input
                      type="date"
                      value={callDate}
                      onChange={(e) => setCallDate(e.target.value)}
                      className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Call Time
                    </label>
                    <input
                      type="time"
                      value={callTime}
                      onChange={(e) => setCallTime(e.target.value)}
                      className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Call Channel
                    </label>
                    <select
                      value={callType}
                      onChange={(e: any) => setCallType(e.target.value)}
                      className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    >
                      <option value="Phone">Phone Call</option>
                      <option value="Google Meet">Google Meet</option>
                      <option value="Zoom">Zoom</option>
                      <option value="Teams">Microsoft Teams</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 font-medium">Quick Date:</span>
                  <button
                    type="button"
                    onClick={() => setQuickDate(0)}
                    className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(1)}
                    className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(2)}
                    className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
                  >
                    +2 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(7)}
                    className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
                  >
                    Next Week
                  </button>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Meeting Objective & Agenda
                  </label>
                  <input
                    type="text"
                    value={callNotes}
                    onChange={(e) => setCallNotes(e.target.value)}
                    placeholder="e.g. Initial scoping, budget alignment, architecture review..."
                    className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-orange-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {scheduledCall && (
                    <button
                      type="button"
                      onClick={() => setIsEditingCall(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveCall}
                    disabled={isSavingCall || !callDate || !callTime}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-[#ff6937] hover:bg-[#e05626] text-white rounded-lg text-xs font-bold transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingCall ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving Call...</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{scheduledCall ? 'Update Call Schedule' : 'Schedule Call'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MODAL FOOTER / PIPELINE STATUS & DONE BUTTON             */}
        {/* ======================================================== */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Pipeline Status:</span>
            <div className="flex gap-1">
              {(['NEW', 'OPEN', 'HOT', 'QUALIFIED', 'IN PROGRESS'] as Lead['status'][]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCurrentStatus(st)}
                    className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                      currentStatus === st
                        ? 'bg-orange-500 text-white shadow-2xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSavingDone}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer shadow-2xs"
              title="Save all changes without closing modal"
            >
              {isSavingDone ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDone}
              disabled={isSavingDone}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer"
              title="Save all changes and close modal"
            >
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>

      <CallConnectModal
        isOpen={Boolean(callModalPlatform)}
        onClose={() => setCallModalPlatform(null)}
        lead={{
          ...lead,
          customer: customerName || lead.customer,
          company: companyName || lead.company,
          email: emailVal || lead.email,
          phone: phoneVal || lead.phone,
        }}
        initialPlatform={callModalPlatform || 'gmeet'}
      />

      {/* Technical Document Viewer Modal */}
      {previewTechDoc && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setPreviewTechDoc(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-purple-600 shrink-0" />
                <span className="text-xs font-bold text-slate-900 truncate">
                  {previewTechDoc.name}
                </span>
                <span className="text-[10px] text-slate-500 shrink-0">
                  ({formatFileSize(previewTechDoc.size)})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewTechDoc.dataUrl}
                  download={previewTechDoc.name}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewTechDoc(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-slate-100 flex items-center justify-center min-h-[360px]">
              {previewTechDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewTechDoc.dataUrl}
                  alt={previewTechDoc.name}
                  className="max-w-full max-h-[70vh] rounded-lg shadow-sm object-contain"
                />
              ) : previewTechDoc.mimeType === 'application/pdf' ||
                previewTechDoc.name.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewTechDoc.dataUrl}
                  title={previewTechDoc.name}
                  className="w-full h-[70vh] rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <div className="text-center space-y-3 p-6 bg-white rounded-xl border border-slate-200 max-w-md">
                  <FileText className="w-10 h-10 text-purple-500 mx-auto" />
                  <div>
                    <div className="text-sm font-bold text-slate-800">
                      {previewTechDoc.name}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Inline preview is available for PDFs and images. Click Download to open this file in your local app.
                    </p>
                  </div>
                  <a
                    href={previewTechDoc.dataUrl}
                    download={previewTechDoc.name}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {previewTechDoc.name}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
