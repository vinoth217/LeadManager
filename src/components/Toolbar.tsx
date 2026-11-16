'use client';

import React from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  SlidersHorizontal,
  LayoutList,
  LayoutGrid,
  UploadCloud,
  DownloadCloud,
} from 'lucide-react';

interface ToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: 'list' | 'grid';
  onViewModeChange: (mode: 'list' | 'grid') => void;
  onExport: () => void;
  workflowLevelFilter?: 'all' | '1' | '2' | '3';
  onWorkflowLevelChange?: (lvl: 'all' | '1' | '2' | '3') => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  onExport,
  workflowLevelFilter = 'all',
  onWorkflowLevelChange,
}) => {
  return (
    <div className="px-8 py-3 bg-white border-b border-[#ebeef2] flex flex-wrap items-center justify-between gap-3">
      {/* Left: Search & Workflow Level Filters */}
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

        <button className="p-2 border border-slate-200/80 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors">
          <Filter className="w-3.5 h-3.5" />
        </button>

        <button className="p-2 border border-slate-200/80 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors">
          <ArrowUpDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Right: View toggles, Import/Export */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center border border-slate-200/80 rounded-lg p-0.5 bg-[#f8fafc]">
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded text-xs transition-colors ${
              viewMode === 'list'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('grid')}
            className={`p-1.5 rounded text-xs transition-colors ${
              viewMode === 'grid'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>

        <button className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200/80 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors">
          <UploadCloud className="w-3.5 h-3.5 text-slate-400" />
          <span>Import</span>
        </button>

        <button
          onClick={onExport}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200/80 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors"
        >
          <DownloadCloud className="w-3.5 h-3.5 text-slate-400" />
          <span>Export</span>
        </button>
      </div>
    </div>
  );
};
