'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  ArrowUpDown,
  LayoutList,
  LayoutGrid,
  Check,
} from 'lucide-react';

export type LeadSortOption =
  | 'newest'
  | 'oldest'
  | 'score_desc'
  | 'score_asc'
  | 'name_asc'
  | 'level_desc';

const SORT_OPTIONS: { value: LeadSortOption; label: string }[] = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'score_desc', label: 'Highest Score' },
  { value: 'score_asc', label: 'Lowest Score' },
  { value: 'name_asc', label: 'Customer (A–Z)' },
  { value: 'level_desc', label: 'Workflow Level (High–Low)' },
];

interface ToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: 'list' | 'grid';
  onViewModeChange: (mode: 'list' | 'grid') => void;
  sortBy?: LeadSortOption;
  onSortChange?: (sort: LeadSortOption) => void;
  workflowLevelFilter?: 'all' | '1' | '2' | '3';
  onWorkflowLevelChange?: (lvl: 'all' | '1' | '2' | '3') => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  sortBy = 'newest',
  onSortChange,
  workflowLevelFilter = 'all',
  onWorkflowLevelChange,
}) => {
  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setIsSortOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSortOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === sortBy)?.label || 'Sort';

  return (
    <div className="px-8 py-3 bg-white border-b border-[#ebeef2] flex flex-wrap items-center justify-between gap-3">
      {/* Left: Search, Workflow Level Filters & Sort */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search leads, company, manager..."
            className="w-full bg-[#f8fafc] border border-slate-200/90 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-400 transition-all"
          />
        </div>

        {/* Workflow Level Pills */}
        {onWorkflowLevelChange && (
          <div className="flex items-center bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/70 text-xs">
            <button
              onClick={() => onWorkflowLevelChange('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] transition-all font-medium ${
                workflowLevelFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              All Levels
            </button>
            <button
              onClick={() => onWorkflowLevelChange('1')}
              className={`px-2.5 py-1 rounded-md text-[11px] transition-all flex items-center gap-1 font-medium ${
                workflowLevelFilter === '1'
                  ? 'bg-amber-500 text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-amber-800'
              }`}
              title="Level 1 Lead Intake & Verification"
            >
              <span>⚡ L1 Intake</span>
            </button>
            <button
              onClick={() => onWorkflowLevelChange('2')}
              className={`px-2.5 py-1 rounded-md text-[11px] transition-all flex items-center gap-1 font-medium ${
                workflowLevelFilter === '2'
                  ? 'bg-blue-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-blue-800'
              }`}
              title="Level 2 Sales Qualified Leads (AI Assigned)"
            >
              <span>💼 L2 Sales</span>
            </button>
            <button
              onClick={() => onWorkflowLevelChange('3')}
              className={`px-2.5 py-1 rounded-md text-[11px] transition-all flex items-center gap-1 font-medium ${
                workflowLevelFilter === '3'
                  ? 'bg-purple-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-purple-800'
              }`}
              title="Level 3 Technical Team Scoping"
            >
              <span>🛠️ L3 Tech Review</span>
            </button>
          </div>
        )}

        {/* Sort Dropdown Button */}
        <div className="relative" ref={sortRef}>
          <button
            type="button"
            onClick={() => setIsSortOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              sortBy !== 'newest' || isSortOpen
                ? 'border-orange-300 bg-orange-50/70 text-orange-700'
                : 'border-slate-200/80 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
            title="Sort leads"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{sortBy === 'newest' ? 'Sort' : currentSortLabel}</span>
          </button>

          {isSortOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 origin-top-left">
              <div className="px-3 py-1 border-b border-slate-100 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sort Leads By
                </span>
              </div>
              {SORT_OPTIONS.map((option) => {
                const isSelected = sortBy === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onSortChange?.(option.value);
                      setIsSortOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-orange-50/80 text-[#ff6937] font-bold'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <span>{option.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#ff6937]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: View toggles */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center border border-slate-200/80 rounded-lg p-0.5 bg-[#f8fafc]">
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            title="List View"
            className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            title="Grid View"
            className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
