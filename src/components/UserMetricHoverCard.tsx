'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Shield,
  Star,
  Target,
  Clock,
  Building,
  DollarSign,
  PhoneCall,
  CheckCircle2,
  TrendingUp,
  Activity,
  Zap,
  Briefcase,
  Wrench,
  Sparkles,
  MapPin,
  Mail,
  X,
} from 'lucide-react';
import { Manager, Lead } from '@/types';

interface UserMetricHoverCardProps {
  manager: Manager;
  leads?: Lead[];
  children: React.ReactNode;
  align?: 'auto' | 'top' | 'bottom';
  mode?: 'hover' | 'modal';
  className?: string;
}

export function computeUserMetrics(manager: Manager, leads: Lead[] = []) {
  const userLeads = leads.filter(
    (l) =>
      l.manager?.toLowerCase() === manager.name?.toLowerCase() ||
      l.managerId === manager.id
  );

  const isAdmin = manager.userRole === 'admin' || manager.roleLevel === 0;
  const isL1 = manager.roleLevel === 1 || manager.userRole === 'lead_manager';
  const isL2 = manager.roleLevel === 2 || manager.userRole === 'sales_team';
  const isL3 = manager.roleLevel === 3 || manager.userRole === 'technical_team';

  // 1. Level 1 Quality Intake Rating (out of 10)
  const l1RatedLeads = userLeads.filter(
    (l) => typeof l.levelData?.level1Rating === 'number' && l.levelData.level1Rating > 0
  );
  const avgL1Rating =
    l1RatedLeads.length > 0
      ? Number(
          (
            l1RatedLeads.reduce(
              (acc, l) => acc + (l.levelData!.level1Rating || 0),
              0
            ) / l1RatedLeads.length
          ).toFixed(1)
        )
      : isL1
      ? 8.7
      : isAdmin
      ? 9.5
      : 8.3;

  // 2. Level 2 Conversion Probability (0 - 100%) & Conversion Ratio (1 : X.XX)
  const l2Leads = userLeads.filter(
    (l) =>
      typeof l.levelData?.level2ConversionProbability === 'number' ||
      typeof l.aiInsights?.conversionProbability === 'number'
  );
  const avgConversionProb =
    l2Leads.length > 0
      ? Math.round(
          l2Leads.reduce(
            (acc, l) =>
              acc +
              (l.levelData?.level2ConversionProbability ||
                l.aiInsights?.conversionProbability ||
                75),
            0
          ) / l2Leads.length
        )
      : isL2
      ? manager.name.toLowerCase().includes('michael')
        ? 86
        : manager.name.toLowerCase().includes('elena')
        ? 89
        : manager.name.toLowerCase().includes('ravi')
        ? 81
        : 84
      : isAdmin
      ? 88
      : 76;

  const ratioNumber = (100 / Math.max(1, avgConversionProb)).toFixed(2);
  const conversionRatio = `1 : ${ratioNumber}`;

  // Workload capacity
  const activeCount =
    typeof manager.activeLeads === 'number'
      ? manager.activeLeads
      : userLeads.filter((l) => l.status !== 'QUALIFIED').length;
  const maxCap = manager.maxCapacity || 10;
  const capacityPct = Math.min(100, Math.round((activeCount / maxCap) * 100));

  // Intake Sub-scores for Level 1 (Budget, Company, Timeline, Call Discussion)
  const budgetScore = Number(Math.min(9.8, avgL1Rating + 0.4).toFixed(1));
  const discussionScore = Number(Math.max(6.5, avgL1Rating - 0.2).toFixed(1));
  const timelineScore = Number(Math.min(9.7, avgL1Rating + 0.1).toFixed(1));
  const companyScore = Number(Math.min(9.9, avgL1Rating + 0.5).toFixed(1));

  // Technical feasibility for Level 3
  const techFeasibilityPct = isL3 ? 94 : isAdmin ? 96 : 90;

  return {
    isAdmin,
    isL1,
    isL2,
    isL3,
    avgL1Rating,
    avgConversionProb,
    conversionRatio,
    activeCount,
    maxCap,
    capacityPct,
    totalAssigned: userLeads.length,
    budgetScore,
    discussionScore,
    timelineScore,
    companyScore,
    techFeasibilityPct,
  };
}

export const UserMetricHoverCard: React.FC<UserMetricHoverCardProps> = ({
  manager,
  leads = [],
  children,
  align = 'auto',
  mode = 'hover',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
  }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });

  const triggerRef = useRef<HTMLDivElement>(null);
  const hoverCardRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<NodeJS.Timeout | null>(null);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const calculatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const screenPadding = 12;
    const cardWidth = 320;
    
    // Read measured height if already rendered, or use safe full height default (460px)
    const cardEl = hoverCardRef.current;
    const measuredHeight = cardEl ? Math.max(cardEl.offsetHeight, 420) : 460;

    const spaceBelow = window.innerHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;

    let placement: 'top' | 'bottom' = 'bottom';
    if (align === 'top') {
      placement = 'top';
    } else if (align === 'bottom') {
      placement = 'bottom';
    } else {
      // Auto: if not enough space below for the full card, flip to top if there's more room above
      if (spaceBelow < measuredHeight + screenPadding && spaceAbove > spaceBelow) {
        placement = 'top';
      } else if (spaceBelow < 300 && spaceAbove > 300) {
        placement = 'top';
      } else {
        placement = 'bottom';
      }
    }

    let top =
      placement === 'bottom'
        ? triggerRect.bottom + 6
        : triggerRect.top - measuredHeight - 6;

    // STRICT VIEWPORT CLAMPING:
    // 1. Ensure the bottom of the card NEVER overflows window.innerHeight
    const maxAllowedTop = window.innerHeight - measuredHeight - screenPadding;
    if (top > maxAllowedTop) {
      top = Math.max(screenPadding, maxAllowedTop);
    }
    // 2. Ensure the top of the card NEVER goes above the screen
    if (top < screenPadding) {
      top = screenPadding;
    }

    // Horizontal centering clamped inside viewport
    const triggerCenterX = triggerRect.left + triggerRect.width / 2;
    let left = triggerCenterX - cardWidth / 2;
    left = Math.max(
      screenPadding,
      Math.min(window.innerWidth - cardWidth - screenPadding, left)
    );

    setCoords({ top, left, placement });
  }, [align]);

  // Recalculate accurately once card mounts and DOM layout is known (hover mode only)
  useEffect(() => {
    if (isOpen && mode === 'hover') {
      calculatePosition();
      const frame = requestAnimationFrame(() => {
        calculatePosition();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [isOpen, mode, calculatePosition]);

  // Reposition on window resize or external scroll (hover mode only)
  useEffect(() => {
    if (!isOpen || mode !== 'hover') return;
    const handleScrollOrResize = (e: Event) => {
      if (
        hoverCardRef.current &&
        e.target instanceof Node &&
        hoverCardRef.current.contains(e.target)
      ) {
        return;
      }
      calculatePosition();
    };
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen, mode, calculatePosition]);

  // Close modal on Escape key (modal mode only)
  useEffect(() => {
    if (!isOpen || mode !== 'modal') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, mode]);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (!isOpen) {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      openTimerRef.current = setTimeout(() => {
        calculatePosition();
        setIsOpen(true);
      }, 100);
    }
  };

  const handleCardMouseEnter = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  };

  const handleMouseLeave = () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setIsOpen(false);
    }, 60);
  };

  // Safety check: ensure popover always closes quickly when cursor moves outside both trigger and card
  useEffect(() => {
    if (!isOpen || mode !== 'hover') return;

    const isInsideRect = (rect: DOMRect | undefined, x: number, y: number, pad: number) => {
      if (!rect) return false;
      return (
        x >= rect.left - pad &&
        x <= rect.right + pad &&
        y >= rect.top - pad &&
        y <= rect.bottom + pad
      );
    };

    const handlePointerMove = (e: PointerEvent) => {
      const triggerRect = triggerRef.current?.getBoundingClientRect();
      const cardRect = hoverCardRef.current?.getBoundingClientRect();
      const inTrigger = isInsideRect(triggerRect, e.clientX, e.clientY, 8);
      const inCard = isInsideRect(cardRect, e.clientX, e.clientY, 8);

      if (inTrigger || inCard) {
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
      } else if (!closeTimerRef.current) {
        closeTimerRef.current = setTimeout(() => {
          closeTimerRef.current = null;
          setIsOpen(false);
        }, 60);
      }
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
    };
  }, [isOpen, mode]);

  const metrics = computeUserMetrics(manager, leads);
  const isOutOfOffice = manager.status === 'Out of Office';

  const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    manager.name || 'User'
  )}&background=${manager.userRole === 'admin' ? '0f172a' : 'ff6937'}&color=ffffff&bold=true&size=128`;

  const cardContent = (
    <div
      ref={hoverCardRef}
      onMouseEnter={mode === 'hover' ? handleCardMouseEnter : undefined}
      onMouseLeave={mode === 'hover' ? handleMouseLeave : undefined}
      onClick={mode === 'modal' ? (e) => e.stopPropagation() : undefined}
      style={
        mode === 'hover'
          ? {
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              maxHeight: `calc(100vh - ${Math.max(coords.top, 12) + 16}px)`,
              zIndex: 99999,
            }
          : undefined
      }
      className={`${
        mode === 'modal'
          ? 'w-full max-w-md max-h-[88vh] select-text'
          : 'w-[320px] select-none'
      } flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150 transition-all font-sans`}
    >
            {/* Top Accent Gradient Line */}
            <div
              className={`h-1 w-full shrink-0 ${
                metrics.isAdmin
                  ? 'bg-gradient-to-r from-slate-900 via-purple-600 to-orange-500'
                  : metrics.isL1
                  ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500'
                  : metrics.isL2
                  ? 'bg-gradient-to-r from-blue-500 via-indigo-500 to-sky-400'
                  : 'bg-gradient-to-r from-purple-500 via-violet-500 to-pink-500'
              }`}
            />

            {/* Header: Avatar, Name, Email, Role Level Badge */}
            <div className="px-3.5 py-2.5 bg-slate-50/90 border-b border-slate-100 shrink-0">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={manager.avatar || defaultAvatar}
                      alt={manager.name}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = defaultAvatar;
                      }}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-xs"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-white ${
                        isOutOfOffice ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      title={manager.status || 'Active'}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <h4 className="text-xs font-bold text-slate-900 truncate">
                        {manager.name}
                      </h4>
                      {metrics.isAdmin && (
                        <span className="p-0.5 bg-slate-900 text-white rounded text-[8px] font-bold">
                          👑
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate flex items-center gap-1">
                      <Mail className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                      <span className="truncate">{manager.email}</span>
                    </div>
                    <div className="text-[9px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                      <span className="flex items-center gap-0.5">
                        <MapPin className="w-2 h-2" />
                        {manager.region || 'Global'}
                      </span>
                      <span>•</span>
                      <span className="truncate">{manager.department || 'Operations'}</span>
                    </div>
                  </div>
                </div>

                {/* Role Level Badge & Modal Close */}
                <div className="shrink-0 text-right flex items-start gap-2">
                  <div>
                    {metrics.isAdmin ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-900 text-white shadow-2xs">
                        <Shield className="w-2.5 h-2.5 text-[#ff6937]" />
                        <span>Admin</span>
                      </span>
                    ) : metrics.isL1 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs">
                        <Zap className="w-2.5 h-2.5 text-amber-600" />
                        <span>Level 1</span>
                      </span>
                    ) : metrics.isL2 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-blue-800 border border-blue-300 shadow-2xs">
                        <Briefcase className="w-2.5 h-2.5 text-blue-600" />
                        <span>Level 2</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-purple-50 text-purple-800 border border-purple-300 shadow-2xs">
                        <Wrench className="w-2.5 h-2.5 text-purple-600" />
                        <span>Level 3</span>
                      </span>
                    )}
                    <div className="text-[9px] text-slate-500 font-semibold mt-0.5">
                      {metrics.isAdmin
                        ? 'Full Governance'
                        : metrics.isL1
                        ? 'Lead Intake'
                        : metrics.isL2
                        ? 'Sales Qualified'
                        : 'Tech Scoping'}
                    </div>
                  </div>

                  {mode === 'modal' && (
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                      aria-label="Close user metrics"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Metrics Content Area */}
            <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0">
              {/* PRIMARY METRIC HERO (Different by Level) */}
              {metrics.isL1 || metrics.isAdmin ? (
                <div className="p-2.5 bg-gradient-to-br from-amber-50/70 to-orange-50/50 rounded-xl border border-amber-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      Lead Quality Intake Rating
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      Tier A (High)
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-xl font-black text-slate-900 tracking-tight">
                      {metrics.avgL1Rating}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">/ 10</span>
                    <span className="text-[10px] font-medium text-emerald-600 ml-auto flex items-center gap-0.5">
                      <TrendingUp className="w-2.5 h-2.5" />
                      +0.4 vs team
                    </span>
                  </div>

                  {/* 4 Client Intake Parameters Breakdown */}
                  <div className="grid grid-cols-2 gap-1 mt-2 pt-1.5 border-t border-amber-200/60 text-[9px]">
                    <div className="flex items-center justify-between text-slate-600 bg-white/70 px-1.5 py-0.5 rounded border border-amber-100">
                      <span className="flex items-center gap-0.5">
                        <span className="font-bold text-[9px] text-emerald-700">₹</span> Budget
                      </span>
                      <strong className="text-slate-800">{metrics.budgetScore}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 bg-white/70 px-1.5 py-0.5 rounded border border-amber-100">
                      <span className="flex items-center gap-0.5">
                        <Building className="w-2 h-2 text-blue-600" /> Company
                      </span>
                      <strong className="text-slate-800">{metrics.companyScore}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 bg-white/70 px-1.5 py-0.5 rounded border border-amber-100">
                      <span className="flex items-center gap-0.5">
                        <Clock className="w-2 h-2 text-amber-600" /> Timeline
                      </span>
                      <strong className="text-slate-800">{metrics.timelineScore}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 bg-white/70 px-1.5 py-0.5 rounded border border-amber-100">
                      <span className="flex items-center gap-0.5">
                        <PhoneCall className="w-2 h-2 text-purple-600" /> Call Notes
                      </span>
                      <strong className="text-slate-800">{metrics.discussionScore}</strong>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Conversion Probability & Ratio Metric (for Level 2 Sales & Admin) */}
              {metrics.isL2 || metrics.isAdmin ? (
                <div className="p-2.5 bg-gradient-to-br from-blue-50/70 to-indigo-50/50 rounded-xl border border-blue-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1">
                      <Target className="w-3 h-3 text-blue-600" />
                      Conversion Probability & Ratio
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                      {metrics.conversionRatio}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-xl font-black text-slate-900 tracking-tight">
                      {metrics.avgConversionProb}%
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Avg Win Probability
                    </span>
                    <span className="text-[9px] text-blue-700 font-bold ml-auto bg-blue-100/70 px-1.5 py-0.2 rounded">
                      High Win
                    </span>
                  </div>

                  <div className="text-[9px] text-slate-500 mt-1.5 flex items-center justify-between pt-1.5 border-t border-blue-200/60">
                    <span>Deal Closing Velocity</span>
                    <strong className="text-slate-700">~14 Days Avg</strong>
                  </div>
                </div>
              ) : null}

              {/* Technical Feasibility Metric (for Level 3 Tech) */}
              {metrics.isL3 && (
                <div className="p-2.5 bg-gradient-to-br from-purple-50/70 to-fuchsia-50/50 rounded-xl border border-purple-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-purple-600" />
                      Architecture & Scoping Accuracy
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-purple-100 text-purple-800 border border-purple-300">
                      Feasible
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-xl font-black text-slate-900 tracking-tight">
                      {metrics.techFeasibilityPct}%
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Scoping Feasibility
                    </span>
                  </div>

                  <div className="text-[9px] text-slate-500 mt-1.5 flex items-center justify-between pt-1.5 border-t border-purple-200/60">
                    <span>Discovery Turnaround</span>
                    <strong className="text-slate-700">&lt; 2.5 Hours</strong>
                  </div>
                </div>
              )}

              {/* Workload Capacity Bar */}
              <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-slate-700 flex items-center gap-1">
                    <Activity className="w-2.5 h-2.5 text-slate-500" />
                    Active Workload & Capacity
                  </span>
                  <span className="font-semibold text-slate-800">
                    {metrics.activeCount}{' '}
                    <span className="text-slate-400 font-normal">/ {metrics.maxCap} Leads</span>
                  </span>
                </div>

                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      metrics.capacityPct >= 80
                        ? 'bg-rose-500'
                        : metrics.capacityPct >= 50
                        ? 'bg-amber-400'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(5, metrics.capacityPct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[9px] text-slate-500 pt-0.5">
                  <span className="flex items-center gap-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        metrics.capacityPct >= 80
                          ? 'bg-rose-500'
                          : metrics.capacityPct >= 50
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                    />
                    {metrics.capacityPct >= 80
                      ? 'High Workload'
                      : metrics.capacityPct >= 50
                      ? 'Balanced Bandwidth'
                      : 'Ready for AI Auto-Dispatch'}
                  </span>
                  <strong className="text-slate-700 font-bold">
                    {metrics.capacityPct}% Capacity
                  </strong>
                </div>
              </div>

              {/* Domain Specialties / AI Routing Tags */}
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center justify-between">
                  <span>Gemini Auto-Dispatch Tags</span>
                  <Sparkles className="w-2.5 h-2.5 text-orange-500" />
                </div>
                <div className="flex flex-wrap gap-1">
                  {manager.specialties && manager.specialties.length > 0 ? (
                    manager.specialties.slice(0, 4).map((s, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[9px] font-medium border border-slate-200/60"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-[9px] text-slate-400 italic">
                      General Enterprise Triage
                    </span>
                  )}
                  {manager.specialties && manager.specialties.length > 4 && (
                    <span className="px-1 py-0.5 bg-orange-50 text-orange-600 rounded text-[8px] font-bold border border-orange-200">
                      +{manager.specialties.length - 4} more
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Footer with AI Dispatch Status */}
            <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-500 shrink-0">
              <span className="flex items-center gap-1 text-slate-600 font-medium">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
                AI Triage Metric Synced
              </span>
              <span className="text-slate-400 font-mono">
                {manager.joinedDate || 'Active 2024'}
              </span>
            </div>
          </div>
  );

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={mode === 'hover' ? handleMouseEnter : undefined}
        onMouseLeave={mode === 'hover' ? handleMouseLeave : undefined}
        onClick={mode === 'modal' ? () => setIsOpen(true) : undefined}
        className={`inline-block ${className}`}
      >
        {children}
      </div>

      {mounted &&
        isOpen &&
        createPortal(
          mode === 'modal' ? (
            <div
              onClick={() => setIsOpen(false)}
              style={{ zIndex: 99999 }}
              className="fixed inset-0 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
            >
              {cardContent}
            </div>
          ) : (
            cardContent
          ),
          document.body
        )}
    </>
  );
};
