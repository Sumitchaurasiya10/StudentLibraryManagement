import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface Option {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  direction?: 'up' | 'down';
  icon?: React.ReactNode;
  pill?: boolean;
}

export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  disabled = false,
  className = '',
  direction = 'down',
  icon,
  pill = false,
}: SearchableSelectProps) {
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

  const selectedOption = options.find((opt) => opt.value === value);

  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger Box (Strict h-9 height & border matching between open and closed state) */}
      <div
        onClick={() => {
          if (!disabled) setIsOpen(true);
        }}
        className={`w-full h-9 bg-white dark:bg-[#14282E] border ${pill ? 'rounded-full px-3.5' : 'rounded-xl px-3'} text-xs flex items-center justify-between transition-colors duration-150 cursor-pointer select-none ${
          isOpen
            ? 'border-[#187F83] dark:border-[#53D6D0] ring-2 ring-[#53D6D0]/30 bg-white dark:bg-[#193138]'
            : 'border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83]/60 dark:hover:border-[#53D6D0]/60'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {icon && <span className="shrink-0 mr-2 flex items-center">{icon}</span>}
        {isOpen ? (
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={selectedOption ? selectedOption.label : placeholder}
            className="flex-1 min-w-0 h-full bg-transparent text-xs text-[#172C30] dark:text-[#EDF7F5] placeholder-[#718589] dark:placeholder-[#8AA4A1] focus:outline-none border-none p-0 leading-none font-semibold"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className={`flex-1 min-w-0 truncate leading-none ${selectedOption ? 'text-[#172C30] dark:text-[#EDF7F5] font-semibold' : 'text-[#718589] dark:text-[#8AA4A1] font-medium'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        )}
        <ChevronDown 
          onClick={(e) => {
            if (isOpen) {
              e.stopPropagation();
              setIsOpen(false);
            }
          }}
          className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-400 transition-transform duration-200 shrink-0 ml-2 cursor-pointer ${isOpen ? 'rotate-180 text-primary' : ''}`} 
        />
      </div>

      {/* Dropdown Panel - Options List directly */}
      {isOpen && (
        <div className={`absolute z-[100] w-full min-w-[220px] bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-xl dark:shadow-2xl overflow-hidden backdrop-blur-md animate-in fade-in-50 duration-200 left-0 p-1 ${
          direction === 'up'
            ? 'bottom-full mb-1.5 slide-in-from-bottom-1'
            : 'top-full mt-1.5 slide-in-from-top-1'
        }`}>
          {/* Options List */}
          <div className="max-h-60 overflow-y-auto scrollbar-thin scrollbar-thumb-[#DCE8E5] dark:scrollbar-thumb-[#315057] py-0.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-xs text-[#718589] dark:text-[#91AAA7] text-center">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left text-xs px-3 py-2 rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-[#285A5B] dark:text-[#EDF7F5] font-bold'
                        : 'text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] hover:text-[#187F83] dark:hover:text-[#53D6D0]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0 ml-2" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
