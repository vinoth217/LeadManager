'use client';

import React, { useState, useMemo } from 'react';
import {
  ChevronDown,
  ChevronUp,
  BarChart3,
  Clock,
  Zap,
  IndianRupee,
  CheckCircle2,
  Circle,
  Compass,
  Share2,
  ShieldCheck,
  AlertTriangle,
  MessageSquare,
  Save,
  Check,
  Sparkles,
} from 'lucide-react';
import { Lead, LevelProgressionData } from '@/types';

export interface Level2EvaluationPayload {
  level2CommercialViability: NonNullable<LevelProgressionData['level2CommercialViability']>;
  level2DecisionAuthority: NonNullable<LevelProgressionData['level2DecisionAuthority']>;
  level2ScopeClarity: NonNullable<LevelProgressionData['level2ScopeClarity']>;
  level2CompetitorRisk: NonNullable<LevelProgressionData['level2CompetitorRisk']>;
  level2GoNoGoVerdict: NonNullable<LevelProgressionData['level2GoNoGoVerdict']>;
  level2Notes: string;
}

interface Level2PreIntegrationAccordionProps {
  lead: Lead;
  budgetVal: string;
  timelineVal: string;
  callDiscussionVal: string;
  qualityRatingVal: number;
  ratingBreakdownVal: {
    budgetScore: number;
    timelineScore: number;
    discussionScore: number;
    companyScore: number;
  };
  evaluation: Level2EvaluationPayload;
  onChangeEvaluation: (next: Level2EvaluationPayload) => void;
  onSaveEvaluation: () => Promise<void>;
  isSaving: boolean;
  saveSuccess: boolean;
}

function parseNumericBudgetINR(raw?: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, '').toLowerCase();
  const match = cleaned.match(/(\d+(\.\d+)?)/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  if (cleaned.includes('cr') || cleaned.includes('crore')) return num * 10000000;
  if (cleaned.includes('l') || cleaned.includes('lakh')) return num * 100000;
  if (cleaned.includes('k')) return num * 1000;
  return num;
}

function getBudgetTier(raw?: string): { label: string; badgeClass: string } {
  if (!raw || !raw.trim()) {
    return { label: 'Unverified', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
  const val = parseNumericBudgetINR(raw);
  if (val >= 2500000) {
    return { label: 'Enterprise Tier', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (val >= 500000) {
    return { label: 'Mid-Market Tier', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' };
  }
  if (val > 0) {
    return { label: 'Starter / MVP Tier', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  return { label: 'Custom Range', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
}

function getSourceIntent(source?: Lead['source']): { label: string; colorClass: string } {
  switch (source) {
    case 'Referral':
      return { label: 'High Intent (Referral)', colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'LinkedIn':
      return { label: 'B2B Direct (LinkedIn)', colorClass: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'Website':
      return { label: 'Inbound Organic', colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    default:
      return { label: 'Social Inbound', colorClass: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
}

function getVerdictStyle(verdict: Level2EvaluationPayload['level2GoNoGoVerdict']): string {
  switch (verdict) {
    case 'Proceed to L3':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'Hold - Needs Info':
      return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'Drop / Disqualify':
      return 'bg-rose-100 text-rose-800 border-rose-300';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

/**
 * Collapsible Level 2 Pre-Integration Metrics & Go/No-Go Discussion Accordion.
 * Surfaces computed deal/velocity/readiness metrics alongside team commercial controls
 * before escalating a lead to Level 3 (Technical Team).
 */
export const Level2PreIntegrationAccordion: React.FC<Level2PreIntegrationAccordionProps> = ({
  lead,
  budgetVal,
  timelineVal,
  callDiscussionVal,
  qualityRatingVal,
  ratingBreakdownVal,
  evaluation,
  onChangeEvaluation,
  onSaveEvaluation,
  isSaving,
  saveSuccess,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const metrics = useMemo(() => {
    const createdDate = lead.created ? new Date(lead.created) : null;
    const now = new Date();
    const ageDays =
      createdDate && !isNaN(createdDate.getTime())
        ? Math.max(0, Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)))
        : 0;

    let l1Velocity = 'Pending L1';
    if (lead.levelData?.level1CompletedAt && createdDate && !isNaN(createdDate.getTime())) {
      const l1Date = new Date(lead.levelData.level1CompletedAt);
      if (!isNaN(l1Date.getTime())) {
        const diffHours = Math.max(0, Math.round((l1Date.getTime() - createdDate.getTime()) / (1000 * 60 * 60)));
        l1Velocity = diffHours < 24 ? `${diffHours}h to qualify` : `${Math.round(diffHours / 24)}d to qualify`;
      }
    } else if (lead.levelData?.level1Verified) {
      l1Velocity = 'Verified in L1';
    }

    const effectiveBudget = budgetVal || lead.estimatedBudget || lead.aiInsights?.estimatedBudget || '';
    const effectiveTimeline = timelineVal || lead.timeline || 'Not specified';
    const hasNotes = Boolean((lead.levelData?.level1CallDiscussion || callDiscussionVal || lead.levelData?.level1Notes || '').trim());
    const hasCall = Boolean(lead.scheduledCall?.date);
    const hasContact = Boolean(lead.email && (lead.phone || '').trim());
    const hasBrdData = Boolean(effectiveBudget && effectiveTimeline !== 'Not specified' && hasNotes);

    const readinessItems = [
      { label: 'L1 Call Notes', done: hasNotes },
      { label: 'Call Scheduled', done: hasCall },
      { label: 'Contact Verified', done: hasContact },
      { label: 'BRD Inputs Ready', done: hasBrdData },
    ];
    const readinessCount = readinessItems.filter((i) => i.done).length;

    const urgency = lead.aiInsights?.urgency || 'Medium';
    const urgencyColor =
      urgency === 'Critical'
        ? 'bg-rose-100 text-rose-800 border-rose-300'
        : urgency === 'High'
        ? 'bg-orange-100 text-orange-800 border-orange-300'
        : urgency === 'Medium'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-100 text-slate-700 border-slate-200';

    return {
      ageDays,
      l1Velocity,
      effectiveBudget,
      budgetTier: getBudgetTier(effectiveBudget),
      effectiveTimeline,
      readinessItems,
      readinessCount,
      urgency,
      urgencyColor,
      sourceIntent: getSourceIntent(lead.source),
      domain: lead.focusArea || lead.aiInsights?.domain || 'General Digital',
      matchConfidence: lead.levelData?.level2AssignedConfidence || lead.aiInsights?.confidence || 0,
    };
  }, [lead, budgetVal, timelineVal, callDiscussionVal]);

  const breakdownRows = [
    { label: 'Budget Feasibility', score: ratingBreakdownVal.budgetScore, color: 'bg-emerald-500' },
    { label: 'Timeline Urgency', score: ratingBreakdownVal.timelineScore, color: 'bg-blue-500' },
    { label: 'Discussion Depth', score: ratingBreakdownVal.discussionScore, color: 'bg-indigo-500' },
    { label: 'Company Authority', score: ratingBreakdownVal.companyScore, color: 'bg-amber-500' },
  ];

  const updateField = <K extends keyof Level2EvaluationPayload>(key: K, value: Level2EvaluationPayload[K]) => {
    onChangeEvaluation({ ...evaluation, [key]: value });
  };

  return (
    <div className="bg-white rounded-xl border border-blue-200 shadow-2xs overflow-hidden">
      {/* Accordion Header */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-white hover:from-blue-100/70 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-blue-600/10 text-blue-700 border border-blue-200">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-blue-950 flex items-center gap-2">
              <span>Pre-Integration Team Evaluation &amp; Go / No-Go Metrics</span>
            </div>
            <div className="text-[10px] text-slate-500">
              Review deal readiness, risk signals &amp; commercial fit before escalating to Level 3
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getVerdictStyle(evaluation.level2GoNoGoVerdict)}`}>
            {evaluation.level2GoNoGoVerdict}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Viability: {evaluation.level2CommercialViability}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            Readiness: {metrics.readinessCount}/4
          </span>
          <span className="ml-1 p-1 rounded-md text-slate-500 hover:bg-slate-200/60">
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {/* Accordion Body */}
      {isOpen && (
        <div className="p-3.5 border-t border-blue-100 space-y-4 bg-slate-50/40">
          {/* PART 1: Automated Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {/* 1. Lead Age & Velocity */}
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-blue-600" />
                  <span>Age &amp; Velocity</span>
                </span>
                {lead.isOverdue && (
                  <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-bold">
                    Overdue
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-slate-900">
                {metrics.ageDays === 0 ? 'Created Today' : `${metrics.ageDays}d in pipeline`}
              </div>
              <div className="text-[11px] text-slate-500">L1 Speed: {metrics.l1Velocity}</div>
            </div>

            {/* 2. Timeline Urgency */}
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-600" />
                  <span>Timeline &amp; Urgency</span>
                </span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${metrics.urgencyColor}`}>
                  {metrics.urgency}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 truncate" title={metrics.effectiveTimeline}>
                {metrics.effectiveTimeline}
              </div>
              <div className="text-[11px] text-slate-500">Delivery window pressure</div>
            </div>

            {/* 3. Deal Value & Budget Tier */}
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <IndianRupee className="w-3 h-3 text-emerald-600" />
                  <span>Deal Value (INR)</span>
                </span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${metrics.budgetTier.badgeClass}`}>
                  {metrics.budgetTier.label}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 truncate">
                {metrics.effectiveBudget || 'Not specified'}
              </div>
              <div className="text-[11px] text-slate-500">
                {lead.levelData?.level1Verified ? 'Verified during L1 intake' : 'Pending budget lock'}
              </div>
            </div>

            {/* 4. Domain & Capability Fit */}
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <Compass className="w-3 h-3 text-indigo-600" />
                  <span>Domain &amp; AI Fit</span>
                </span>
                {metrics.matchConfidence > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">
                    {metrics.matchConfidence}% Fit
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-slate-900 truncate" title={metrics.domain}>
                {metrics.domain}
              </div>
              <div className="text-[11px] text-slate-500">
                L1 Rating: <strong>{Number(lead.levelData?.level1Rating || qualityRatingVal || 0).toFixed(1)}/10</strong>
              </div>
            </div>

            {/* 5. Lead Source Channel */}
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <Share2 className="w-3 h-3 text-purple-600" />
                  <span>Source Channel</span>
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900">{lead.source || 'Website'}</div>
              <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-semibold border ${metrics.sourceIntent.colorClass}`}>
                {metrics.sourceIntent.label}
              </span>
            </div>

            {/* 6. Discovery Readiness Checklist */}
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  <span>Discovery Readiness</span>
                </span>
                <span className="text-[10px] font-bold text-blue-700">{metrics.readinessCount}/4</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {metrics.readinessItems.map((item) => (
                  <div key={item.label} className="flex items-center gap-1 text-[10px] text-slate-700">
                    {item.done ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                    ) : (
                      <Circle className="w-3 h-3 text-slate-300 shrink-0" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7. L1 Quality Breakdown (4-Pillar Mini Bars) */}
          <div className="bg-white rounded-lg p-3 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>L1 Quality Score Breakdown</span>
              </span>
              <span className="text-[10px] text-slate-500">
                Overall: <strong className="text-slate-800">{Number(lead.levelData?.level1Rating || qualityRatingVal || 0).toFixed(1)} / 10</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {breakdownRows.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-600 truncate">{row.label}</span>
                    <strong className="text-slate-800">{row.score}/10</strong>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`${row.color} h-1.5 rounded-full transition-all duration-300`}
                      style={{ width: `${Math.min(100, Math.max(0, row.score * 10))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PART 2: Commercial & Go/No-Go Team Discussion Controls */}
          <div className="bg-white rounded-lg p-3 border border-blue-200/80 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[11px] font-bold text-blue-950 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-blue-600" />
                <span>Sales Team Commercial &amp; Risk Assessment (Pre-L3)</span>
              </span>
              <span className="text-[10px] text-slate-500">Discuss with team before technical integration</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* 8. Commercial Viability */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  Commercial Viability
                </label>
                <select
                  value={evaluation.level2CommercialViability}
                  onChange={(e) =>
                    updateField(
                      'level2CommercialViability',
                      e.target.value as Level2EvaluationPayload['level2CommercialViability']
                    )
                  }
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                >
                  <option value="High">High (Strong Margin)</option>
                  <option value="Moderate">Moderate (Negotiable)</option>
                  <option value="Low">Low (Tight Budget)</option>
                </select>
              </div>

              {/* 9. Decision-Maker Authority */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  Decision Authority
                </label>
                <select
                  value={evaluation.level2DecisionAuthority}
                  onChange={(e) =>
                    updateField(
                      'level2DecisionAuthority',
                      e.target.value as Level2EvaluationPayload['level2DecisionAuthority']
                    )
                  }
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                >
                  <option value="Economic Buyer">Economic Buyer</option>
                  <option value="Technical Evaluator">Technical Evaluator</option>
                  <option value="Champion">Internal Champion</option>
                  <option value="Unknown">Unknown / Unverified</option>
                </select>
              </div>

              {/* 10. Scope Clarity & Integration Risk */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  Scope &amp; Integration Risk
                </label>
                <select
                  value={evaluation.level2ScopeClarity}
                  onChange={(e) =>
                    updateField(
                      'level2ScopeClarity',
                      e.target.value as Level2EvaluationPayload['level2ScopeClarity']
                    )
                  }
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                >
                  <option value="Clear">Clear Scope</option>
                  <option value="Needs Discovery">Needs Discovery</option>
                  <option value="High Risk">High Integration Risk</option>
                </select>
              </div>

              {/* 11. Competitor / Loss Risk */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  Competitor Risk
                </label>
                <select
                  value={evaluation.level2CompetitorRisk}
                  onChange={(e) =>
                    updateField(
                      'level2CompetitorRisk',
                      e.target.value as Level2EvaluationPayload['level2CompetitorRisk']
                    )
                  }
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                >
                  <option value="Low">Low (Exclusive / Warm)</option>
                  <option value="Medium">Medium (Evaluating)</option>
                  <option value="High">High (Multi-Vendor Bid)</option>
                </select>
              </div>
            </div>

            {/* 12. Team Go / No-Go Verdict & Discussion Notes */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[10px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
                  <MessageSquare className="w-3 h-3 text-blue-600" />
                  <span>Team Go / No-Go Verdict &amp; Discussion Notes</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    ['Pending Review', 'Proceed to L3', 'Hold - Needs Info', 'Drop / Disqualify'] as const
                  ).map((option) => {
                    const active = evaluation.level2GoNoGoVerdict === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => updateField('level2GoNoGoVerdict', option)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${
                          active
                            ? getVerdictStyle(option) + ' ring-1 ring-offset-1 ring-blue-300'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              <textarea
                rows={2}
                value={evaluation.level2Notes}
                onChange={(e) => updateField('level2Notes', e.target.value)}
                placeholder="Summarize team discussion: commercial terms, decision-maker buy-in, blockers, or reasons to proceed/hold before Level 3 technical scoping..."
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-500">
                  {saveSuccess ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Team evaluation saved
                    </span>
                  ) : (
                    'Saves to lead record for L2 & L3 visibility'
                  )}
                </span>
                <button
                  type="button"
                  onClick={onSaveEvaluation}
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Team Evaluation'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
