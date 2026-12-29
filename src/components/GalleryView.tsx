import React, { useMemo, useState } from 'react';
import { ProjectRecord } from '../types/studio';
import {
  CheckSquare,
  ChevronLeft,
  Copy,
  FilePlus2,
  Film,
  Info,
  MoreHorizontal,
  Play,
  Plus,
  Share2,
  Square,
  Trash2,
  X,
} from 'lucide-react';

interface GalleryViewProps {
  projects: ProjectRecord[];
  currentProjectId: string;
  currentThumbnailUrl?: string;
  currentFrameCount: number;
  localBackupEnabled: boolean;
  onToggleLocalBackup: () => void;
  onOpenProject: (project: ProjectRecord, autoPlay?: boolean) => void;
  onNewCanvas: () => void;
  onNewBlankFile: () => void;
  onDuplicateProject: (project: ProjectRecord) => void;
  onDeleteProjects: (ids: string[]) => void;
  onExportProject: (project: ProjectRecord) => void;
  onBack?: () => void;
}

export function GalleryView({
  projects,
  currentProjectId,
  currentThumbnailUrl,
  currentFrameCount,
  localBackupEnabled,
  onToggleLocalBackup,
  onOpenProject,
  onNewCanvas,
  onNewBlankFile,
  onDuplicateProject,
  onDeleteProjects,
  onExportProject,
  onBack,
}: GalleryViewProps) {
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string>(currentProjectId);
  const [infoProject, setInfoProject] = useState<ProjectRecord | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? projects[0],
    [activeId, projects]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Local';
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F7F7F8] text-[#111827] overflow-hidden">
      {/* Exact iOS-style Light Header matching video 00:07 & 00:11 */}
      <header className="h-[46px] shrink-0 px-3 bg-[#EFEFF1] border-b border-[#D4D4D8] flex items-center justify-between">
        <button
          type="button"
          onClick={() => (onBack ? onBack() : activeProject && onOpenProject(activeProject, false))}
          className="inline-flex items-center gap-0.5 text-sm font-medium text-[#007AFF] hover:opacity-80"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>Back</span>
        </button>

        <h1 className="text-[15px] font-bold text-[#111827] tabular-nums">
          My Gallery ({projects.length})
        </h1>

        <button
          type="button"
          onClick={() => {
            setSelectMode((s) => !s);
            setSelectedIds([]);
          }}
          className="text-sm font-medium text-[#007AFF] hover:opacity-80"
        >
          {selectMode ? 'Done' : 'Select'}
        </button>
      </header>

      {/* Cloud/Local Backup Sub-strip matching video 00:11 */}
      <div className="h-[40px] shrink-0 px-3.5 bg-[#FFFFFF] border-b border-[#E4E4E7] flex items-center gap-3 overflow-x-auto">
        <span className="text-xs font-medium text-[#18181B] whitespace-nowrap">Local Backup</span>
        <button
          type="button"
          role="switch"
          aria-checked={localBackupEnabled}
          onClick={onToggleLocalBackup}
          className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
            localBackupEnabled ? 'bg-[#34C759]' : 'bg-[#D1D5DB]'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
              localBackupEnabled ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
        <span className="text-[11px] text-[#6B7280] whitespace-nowrap">
          Automatic on-device save across sessions
        </span>
      </div>

      {/* Batch Action Bar when Select is active */}
      {selectMode && (
        <div className="px-3.5 py-2 bg-[#EBF3FF] border-b border-[#BFDBFE] flex items-center justify-between text-xs">
          <span className="font-mono tabular-nums text-[#1D4ED8]">{selectedIds.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => {
                selectedIds.forEach((id) => {
                  const p = projects.find((item) => item.id === id);
                  if (p) onDuplicateProject(p);
                });
                setSelectedIds([]);
                setSelectMode(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#D4D4D8] text-[#111827] disabled:opacity-40"
            >
              <Copy className="w-3.5 h-3.5" /> Duplicate
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => {
                onDeleteProjects(selectedIds);
                setSelectedIds([]);
                setSelectMode(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-rose-200 text-rose-600 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Clean White Artwork Grid or Empty State */}
      <div className="flex-1 overflow-y-auto studio-scroll p-3.5">
        {projects.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#E5E7EB] flex items-center justify-center text-[#52525B]">
              <FilePlus2 className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#111827]">
                এখনো কোনো প্রজেক্ট বা ফাইল তৈরি করা হয়নি
              </div>
              <div className="text-xs text-[#6B7280] max-w-xs">
                আগে থেকে কোনো ডেমো ফাইল রাখা হয়নি। নতুন প্রজেক্ট বা একদম ফাঁকা ফাইল তৈরি করে শুরু করুন।
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onNewCanvas}
                className="px-4 py-2 rounded-xl bg-[#007AFF] hover:bg-[#0066d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                New Project
              </button>
              <button
                type="button"
                onClick={onNewBlankFile}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#F4F4F5] text-[#111827] border border-[#D4D4D8] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <FilePlus2 className="w-4 h-4" />
                New Blank File
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {projects.map((project) => {
            const isCurrent = project.id === currentProjectId;
            const isFocused = project.id === activeId;
            const isChecked = selectedIds.includes(project.id);
            const thumb = isCurrent && currentThumbnailUrl ? currentThumbnailUrl : project.thumbnailUrl;
            const frames = isCurrent ? currentFrameCount : project.frameCount ?? project.targetFrameCount;

            return (
              <div
                key={project.id}
                onClick={() => {
                  if (selectMode) toggleSelect(project.id);
                  else setActiveId(project.id);
                }}
                onDoubleClick={() => {
                  if (!selectMode) onOpenProject(project, false);
                }}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <div
                  className={`relative w-full aspect-[4/3] bg-white rounded-sm overflow-hidden border transition-all ${
                    isChecked
                      ? 'border-[#007AFF] ring-2 ring-[#007AFF]/40'
                      : isFocused
                        ? 'border-[#007AFF] ring-1 ring-[#007AFF]/40'
                        : 'border-[#D4D4D8] group-hover:border-[#A1A1AA]'
                  }`}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={project.name}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#9CA3AF]">
                      <span className="text-[11px] font-mono tabular-nums">
                        {project.width}×{project.height}
                      </span>
                    </div>
                  )}

                  {/* Top-right Animation Film Icon matching video */}
                  {frames > 1 && (
                    <span className="absolute top-1.5 right-1.5 w-6 h-5 rounded-sm bg-white/90 border border-[#52525B] flex items-center justify-center text-[#18181B]">
                      <Film className="w-3.5 h-3.5" />
                    </span>
                  )}

                  {selectMode && (
                    <div className="absolute top-1.5 left-1.5 bg-white/90 rounded p-0.5">
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-[#007AFF]" />
                      ) : (
                        <Square className="w-4 h-4 text-[#71717A]" />
                      )}
                    </div>
                  )}
                </div>

                <div className="w-full text-center">
                  <div className="text-xs font-medium text-[#18181B] truncate">
                    {project.name}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[#71717A]">
                    {project.width}×{project.height} · {project.fps}fps
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* Exact Light Bottom Toolbar matching video 00:07 & 00:11: + | (i) | ▶ | Share | ••• | Edit */}
      <footer className="h-[52px] shrink-0 px-3 bg-[#EFEFF1] border-t border-[#D4D4D8] flex items-center justify-between text-[#007AFF] pb-safe">
        <button
          type="button"
          onClick={onNewCanvas}
          title="New Canvas"
          aria-label="New Canvas"
          className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-lg"
        >
          <Plus className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={() => activeProject && setInfoProject(activeProject)}
          title="Artwork Info"
          aria-label="Artwork Info"
          className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-lg"
        >
          <Info className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => activeProject && onOpenProject(activeProject, true)}
          title="Play Animation"
          aria-label="Play Animation"
          className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-lg"
        >
          <Play className="w-5 h-5 fill-[#007AFF]" />
        </button>

        <button
          type="button"
          onClick={() => activeProject && onExportProject(activeProject)}
          title="Share / Export"
          aria-label="Share / Export"
          className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-lg"
        >
          <Share2 className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => activeProject && onDuplicateProject(activeProject)}
          title="Duplicate Selected"
          aria-label="Duplicate Selected"
          className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-lg"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => activeProject && onOpenProject(activeProject, false)}
          className="px-3 py-1.5 text-sm font-semibold text-[#007AFF] hover:bg-black/5 rounded-lg"
        >
          Edit
        </button>
      </footer>

      {/* Info Modal */}
      {infoProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setInfoProject(null)}
        >
          <div
            className="w-full max-w-xs bg-white text-[#18181B] rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E4E4E7] flex items-center justify-between">
              <span className="text-sm font-semibold">Artwork Info</span>
              <button type="button" onClick={() => setInfoProject(null)}>
                <X className="w-4 h-4 text-[#71717A]" />
              </button>
            </div>
            <div className="p-4 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-[#F4F4F5]">
                <span className="text-[#71717A]">Title</span>
                <span className="font-medium">{infoProject.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F4F4F5]">
                <span className="text-[#71717A]">Size</span>
                <span className="font-mono tabular-nums">
                  {infoProject.width} × {infoProject.height}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F4F4F5]">
                <span className="text-[#71717A]">FPS</span>
                <span className="font-mono tabular-nums">{infoProject.fps}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#71717A]">Updated</span>
                <span className="font-mono">{formatDate(infoProject.updatedAt)}</span>
              </div>
            </div>
            <div className="px-4 pb-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onDuplicateProject(infoProject);
                  setInfoProject(null);
                }}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D4D4D8] text-[#18181B]"
              >
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = infoProject;
                  setInfoProject(null);
                  onOpenProject(target, false);
                }}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#007AFF] text-white"
              >
                Edit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
