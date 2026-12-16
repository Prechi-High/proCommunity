import { RefObject } from "react";
import { Search, X } from "lucide-react";

interface DiscoverSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  isFocused: boolean;
  onFocusChange: (focused: boolean) => void;
  onClear: () => void;
  onCancel: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  placeholder?: string;
}

export function DiscoverSearchBar({
  query,
  onQueryChange,
  isFocused,
  onFocusChange,
  onClear,
  onCancel,
  inputRef,
  placeholder = "Search products, creators, circles, routines",
}: DiscoverSearchBarProps) {
  return (
    <div className="flex items-center gap-2.5 w-full">
      <div
        className={`flex-1 min-h-[46px] px-4 rounded-full bg-[#F5F1F1] dark:bg-[#120C0E] border flex items-center gap-2.5 transition-colors ${
          isFocused
            ? "border-[#690719] dark:border-[#D1687A] ring-1 ring-[#690719]/20 dark:ring-[#D1687A]/30"
            : "border-[#ECE6E7] dark:border-[#261C1F] hover:border-[#690719]/40 dark:hover:border-[#3A2B30]"
        }`}
      >
        <Search
          size={18}
          strokeWidth={2}
          className="text-[#690719] dark:text-[#A8A1A2] shrink-0"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => onFocusChange(true)}
          placeholder={placeholder}
          className="w-full bg-transparent text-[14.5px] text-[#111111] dark:text-[#F5F3F2] placeholder-[#6B6B6B] dark:placeholder-[#787072] outline-none border-none py-2"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search input"
            onClick={onClear}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      {isFocused ? (
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-3.5 rounded-full text-[13.5px] font-semibold text-[#690719] dark:text-[#D1687A] hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          Cancel
        </button>
      ) : null}
    </div>
  );
}
