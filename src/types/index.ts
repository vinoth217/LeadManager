export type LeadStatus = 'HOT' | 'OPEN' | 'NEW' | 'QUALIFIED' | 'IN PROGRESS' | 'PENDING';

export type LeadSource = 'Website' | 'LinkedIn' | 'X' | 'Facebook' | 'Instagram' | 'Referral';

// User Level Hierarchy:
// Level 0: Super Admin (Full Oversight across all tiers)
// Level 1: Lead Manager (Intake & Basic Information Verification)
// Level 2: Sales Team (Commercial Qualification, Client Discovery & Calls)
// Level 3: Technical Team (Technical Scoping, Architecture & Feasibility)
export type UserRoleLevel = 0 | 1 | 2 | 3;

export type UserSystemRole = 'admin' | 'specialist' | 'member' | 'lead_manager' | 'sales_team' | 'technical_team';

export type UserStatus = 'Active' | 'Invited' | 'Suspended' | 'Out of Office';

export interface Manager {
  id: string;
  name: string;
  role: string;
  avatar: string;
  email: string;
  password?: string;
  phone?: string;
  userRole?: UserSystemRole;
  roleLevel?: UserRoleLevel; // 1 = Lead Manager, 2 = Sales Team, 3 = Technical Team (Admin has all levels)
  status?: UserStatus;
  department?: string;
  specialties: string[];
  region: string;
  activeLeads: number;
  maxCapacity: number;
  joinedDate?: string;
}

export interface ScheduledCall {
  date: string;
  time: string;
  type?: 'Phone' | 'Google Meet' | 'Zoom' | 'Teams';
  notes?: string;
  status?: 'Scheduled' | 'Completed' | 'Cancelled';
  duration?: string; // e.g. "04:22"
  callMode?: 'Phone (tel:)' | 'Google Meet' | 'Microsoft Teams';
  updatedAt?: string;
}

// Workflow Level of the Lead:
// 1 = Level 1 (Lead Manager Intake & Client Basic Info)
// 2 = Level 2 (Sales Team Qualification & Proposal)
// 3 = Level 3 (Technical Team Architecture & Scoping)
export type WorkflowLevel = 1 | 2 | 3;

export interface TechnicalDocument {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  dataUrl: string;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface LevelProgressionData {
  // Level 1: Lead Manager basic info validation
  level1Verified?: boolean;
  level1Notes?: string;
  level1CallDiscussion?: string; // Detailed call discussion textarea from intake
  level1Rating?: number; // Quality Rating out of 10
  level1RatingExplanation?: string; // AI explanation for the rating
  level1CompletedAt?: string;
  level1CompletedBy?: string;

  // Level 2: Gemini AI assignment to Sales Team & Conversion Probability Ratio
  level2AssignedTo?: string;
  level2AssignedReason?: string;
  level2AssignedConfidence?: number;
  level2ConversionProbability?: number; // 0 - 100% conversion probability
  level2ConversionRatio?: string; // e.g. "1 : 1.19" or "84% High"
  level2ConversionAnalysis?: string; // AI analysis of conversion ratio
  level2CommercialViability?: 'High' | 'Moderate' | 'Low';
  level2DecisionAuthority?: 'Economic Buyer' | 'Technical Evaluator' | 'Champion' | 'Unknown';
  level2ScopeClarity?: 'Clear' | 'Needs Discovery' | 'High Risk';
  level2CompetitorRisk?: 'Low' | 'Medium' | 'High';
  level2GoNoGoVerdict?: 'Pending Review' | 'Proceed to L3' | 'Hold - Needs Info' | 'Drop / Disqualify';
  level2Notes?: string;
  level2CompletedAt?: string;
  level2CompletedBy?: string;

  // Level 3: Technical Team Scoping
  level3AssignedTo?: string;
  level3AssignedReason?: string;
  level3Feasibility?: 'Feasible' | 'Feasible with Constraints' | 'Needs Discovery' | 'Complex / High Effort';
  level3TechStack?: string[];
  level3EstimatedEffort?: string;
  level3Notes?: string;
  level3Documents?: TechnicalDocument[];
  level3CompletedAt?: string;
  level3CompletedBy?: string;
}

export interface Lead {
  id: string;
  customer: string;
  company: string;
  email: string;
  phone?: string;
  status: LeadStatus;
  manager: string; // manager name
  managerId?: string;
  source: LeadSource;
  score: number; // 1 to 10
  created: string;
  focusArea?: string;
  message?: string;
  isFavourite?: boolean;
  isOverdue?: boolean;
  scheduledCall?: ScheduledCall;
  aiInsights?: {
    tags: string[];
    urgency: 'Low' | 'Medium' | 'High' | 'Critical';
    estimatedBudget?: string;
    domain: string;
    assignedReason: string;
    confidence: number; // e.g. 95%
    autoAssigned: boolean;
    engine?: string;
    conversionProbability?: number; // 0 - 100%
    conversionRatio?: string; // e.g. "1 : 1.19"
  };

  // Level Tracking & Qualification Data
  workflowLevel?: WorkflowLevel; // 1 = Lead Manager, 2 = Sales Team, 3 = Technical Team
  levelData?: LevelProgressionData;
  estimatedBudget?: string;
  timeline?: string;
}

export interface MetricStat {
  count: number;
  changePercent: number;
  trend?: number[];
}

export interface LeadStats {
  newLeads: MetricStat;
  qualifiedLeads: MetricStat;
  avgResponseTime: { value: string; changePercent: number; trend?: number[] };
  hotLeads: MetricStat;
  totalCount: number;
}
