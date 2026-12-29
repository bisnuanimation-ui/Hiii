import React, { useMemo, useState } from 'react';
import {
  MATERIAL_LIBRARY,
  MaterialAsset,
  renderMaterialThumbnail,
} from '../lib/materials';
import { Search, Star, X } from 'lucide-react';

interface MaterialsDrawerProps {
  onApplyMaterial: (asset: MaterialAsset) => void;
  onClose: () => void;
}

export function MaterialsDrawer({ onApplyMaterial, onClose }: MaterialsDrawerProps) {
  const [tab, setTab] = useState<'all' | 'favorites' | 'history'>('all');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('komaflow_mat_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [history, setHistory] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('komaflow_mat_hist') || '[]');
    } catch {
      return [];
    }
  });

  const thumbnails = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of MATERIAL_LIBRARY) {
      map[m.id] = renderMaterialThumbnail(m);
    }
    return map;
  }, []);

  const toggleFav = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem('komaflow_mat_favs', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSelect = (asset: MaterialAsset) => {
    setHistory((prev) => {
      const next = [asset.id, ...prev.filter((x) => x !== asset.id)].slice(0, 12);
      try {
        localStorage.setItem('komaflow_mat_hist', JSON.stringify(next));
      } catch {}
      return next;
    });
    onApplyMaterial(asset);
  };

  const filtered = MATERIAL_LIBRARY.filter((m) => {
    if (tab === 'favorites' && !favorites.includes(m.id)) return false;
    if (tab === 'history' && !history.includes(m.id)) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.tags.some((t) => t.includes(q))
      );
    }
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#1C1E24] border border-[#2A2D36] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#2A2D36] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Materials</h2>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {filtered.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close materials"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-[#2A2D36]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs & Search */}
        <div className="px-4 py-2.5 border-b border-[#2A2D36] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-0.5 bg-[#141519] rounded-lg border border-[#2A2D36]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'history', label: 'History' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  tab === t.id ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search textures, poses…"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#141519] border border-[#2A2D36] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        {/* Material Grid */}
        <div className="flex-1 overflow-y-auto studio-scroll p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              No materials match this filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filtered.map((asset) => {
                const isFav = favorites.includes(asset.id);
                return (
                  <div
                    key={asset.id}
                    className="group bg-[#141519] border border-[#2A2D36] hover:border-[#3B82F6] rounded-xl overflow-hidden transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelect(asset)}
                      className="w-full text-left"
                    >
                      <div className="aspect-[16/11] bg-white overflow-hidden">
                        <img
                          src={thumbnails[asset.id]}
                          alt={asset.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                      </div>
                      <div className="px-2.5 py-2 flex items-center justify-between gap-1">
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-[#F1F5F9] truncate">
                            {asset.title}
                          </div>
                          <div className="text-[10px] text-[#64748B] truncate">
                            {asset.category}
                          </div>
                        </div>
                      </div>
                    </button>
                    <div className="px-2.5 pb-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => toggleFav(asset.id)}
                        aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
                        className="text-[#64748B] hover:text-[#F59E0B]"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav ? 'fill-[#F59E0B] text-[#F59E0B]' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
