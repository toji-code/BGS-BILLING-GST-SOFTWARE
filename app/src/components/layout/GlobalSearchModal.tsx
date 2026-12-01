import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Users,
  Package,
  FileText,
  Zap,
  ArrowRight,
  CornerDownLeft,
} from 'lucide-react';
import { useUIStore } from '../../store/ui.store';
import { SearchResultItem } from '../../types/search';
import { cn } from '../ui/button';

export const GlobalSearchModal: React.FC = () => {
  const { isSearchOpen, setSearchOpen, setCurrentRoute } = useUIStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Load results on query change
  const fetchResults = useCallback(async (q: string) => {
    setIsLoading(true);
    try {
      const res = await window.api.searchQuery(q);
      if (res.success && res.results) {
        setResults(res.results);
        setSelectedIndex(0);
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSearchOpen) {
      setQuery('');
      fetchResults('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isSearchOpen, fetchResults]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (isSearchOpen) {
        fetchResults(query);
      }
    }, 150);
    return () => clearTimeout(handler);
  }, [query, isSearchOpen, fetchResults]);

  // Escape closes modal cleanly (opening is handled globally in AppShell)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSearchOpen) {
        e.preventDefault();
        setSearchOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, setSearchOpen]);

  useEffect(() => {
    if (isSearchOpen && selectedIndex >= 0) {
      itemRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, isSearchOpen]);

  // Arrow key navigation inside modal
  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        handleSelectItem(results[selectedIndex]);
      }
    }
  };

  const handleSelectItem = (item: SearchResultItem) => {
    setSearchOpen(false);
    if (item.route) {
      setCurrentRoute(item.route);
    }
  };

  if (!isSearchOpen) return null;

  return (
    <div
      onClick={() => setSearchOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50 duration-150"
    >
      <div
        className="w-full max-w-2xl bg-card border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[75vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 border-b border-border bg-background/50">
          <Search className="w-5 h-5 text-muted-foreground mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search parties, items, SKU, invoices, or quick actions..."
            className="w-full py-4 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1 hover:bg-secondary rounded-md text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div ref={listRef} className="overflow-y-auto p-2 divide-y divide-border/30 max-h-[55vh]">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              {isLoading ? 'Searching indexed database...' : `No matching records found for "${query}"`}
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                let Icon = Zap;
                let iconColor = 'text-amber-500 bg-amber-500/10';

                if (item.category === 'party') {
                  Icon = Users;
                  iconColor = 'text-sky-500 bg-sky-500/10';
                } else if (item.category === 'item') {
                  Icon = Package;
                  iconColor = 'text-emerald-500 bg-emerald-500/10';
                } else if (item.category === 'voucher') {
                  Icon = FileText;
                  iconColor = 'text-indigo-500 bg-indigo-500/10';
                }

                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      'flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all',
                      isSelected
                        ? 'bg-primary/10 text-primary shadow-sm border border-primary/20'
                        : 'hover:bg-secondary/60 text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', iconColor)}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col overflow-hidden">
                        <span className="text-sm font-semibold truncate tracking-tight">
                          {item.title}
                        </span>
                        <span className="text-xs text-muted-foreground truncate">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 ml-3">
                      {item.badge && (
                        <span
                          className={cn(
                            'text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold',
                            isSelected
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-secondary text-muted-foreground border border-border/80'
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                      {isSelected && (
                        <CornerDownLeft className="w-3.5 h-3.5 text-primary opacity-80" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer Keymap Helper */}
        <div className="px-4 py-2.5 border-t border-border bg-secondary/30 flex items-center justify-between text-[11px] text-muted-foreground select-none">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-background rounded border border-border font-mono text-[10px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-background rounded border border-border font-mono text-[10px]">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-background rounded border border-border font-mono text-[10px]">↵</kbd>
              Select
            </span>
          </div>
          <span>Universal Search Parity</span>
        </div>
      </div>
    </div>
  );
};
