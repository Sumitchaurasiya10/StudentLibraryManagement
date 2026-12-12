import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface Option {
  value: string;
  label: string;
  sublabel?: string;
}

interface MultiSearchableSelectProps {
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  direction?: 'up' | 'down';
}

export default function MultiSearchableSelect({
  options,
  value = [],
  onChange,
  placeholder = 'Select options...',
  disabled = false,
  className = '',
  direction = 'down',
}: MultiSearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus input when opened & reset search term when closed
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      setSearchTerm('');
    }
  }, [isOpen]);

  const selectedOptions = options.filter((opt) => value.includes(opt.value));

  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (opt.sublabel && opt.sublabel.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleToggleOption = (optValue: string) => {
    if (value.includes(optValue)) {
      onChange(value.filter((v) => v !== optValue));
    } else {
      onChange([...value, optValue]);
    }
  };

  const getDisplayText = () => {
    if (selectedOptions.length === 0) return placeholder;
    if (selectedOptions.length === 1) return selectedOptions[0].label;
    if (selectedOptions.length === 2) return `${selectedOptions[0].label}, ${selectedOptions[1].label}`;
    return `${selectedOptions[0].label}, ${selectedOptions[1].label} (+${selectedOptions.length - 2})`;
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger Box */}
      <div
        onClick={() => {
          if (!disabled) setIsOpen(!isOpen);
        }}
        className={`w-full h-9 bg-white dark:bg-[#14282E] border rounded-xl px-3 text-xs flex items-center justify-between transition-colors duration-150 cursor-pointer select-none ${
          isOpen
            ? 'border-[#187F83] dark:border-[#53D6D0] ring-2 ring-[#53D6D0]/30 bg-white dark:bg-[#193138]'
            : 'border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83]/60 dark:hover:border-[#53D6D0]/60'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {isOpen ? (
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Type to filter..."
            className="flex-1 min-w-0 h-full bg-transparent text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none border-none p-0 leading-none"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <div className="flex-1 min-w-0 flex items-center gap-1.5 truncate">
            {selectedOptions.length > 0 ? (
              <span className="truncate text-slate-900 dark:text-white font-medium">
                {getDisplayText()}
              </span>
            ) : (
              <span className="truncate text-slate-500 dark:text-slate-400">{placeholder}</span>
            )}
          </div>
        )}
        
        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {selectedOptions.length > 0 && !isOpen && (
            <span className="px-1.5 py-0.5 text-[9px] font-black bg-primary/20 text-primary border border-primary/30 rounded-md">
              {selectedOptions.length}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-400 transition-transform duration-200 cursor-pointer ${
              isOpen ? 'rotate-180 text-primary' : ''
            }`}
          />
        </div>
      </div>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          className={`absolute z-[100] min-w-full w-max max-w-xs bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-xl dark:shadow-2xl overflow-hidden backdrop-blur-md animate-in fade-in-50 duration-200 left-0 p-1 ${
            direction === 'up'
              ? 'bottom-full mb-1.5 slide-in-from-bottom-1'
              : 'top-full mt-1.5 slide-in-from-top-1'
          }`}
        >
          {/* Options List */}
          <div className="max-h-56 overflow-y-auto scrollbar-thin scrollbar-thumb-[#DCE8E5] dark:scrollbar-thumb-[#315057] py-0.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-xs text-[#718589] dark:text-[#91AAA7] text-center">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = value.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => handleToggleOption(opt.value)}
                    className={`w-full text-left text-xs px-3 py-2 rounded-xl flex items-center justify-between transition-colors cursor-pointer select-none ${
                      isSelected
                        ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-[#285A5B] dark:text-[#EDF7F5] font-bold'
                        : 'text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] hover:text-[#187F83] dark:hover:text-[#53D6D0]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="accent-[#187F83] dark:accent-[#53D6D0] w-3.5 h-3.5 rounded cursor-pointer pointer-events-none"
                      />
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {opt.sublabel && (
                      <span className="font-extrabold text-[11px] shrink-0 ml-3 opacity-90">{opt.sublabel}</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
