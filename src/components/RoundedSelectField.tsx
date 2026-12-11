import React, { useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

export interface RoundedSelectOption {
  value: string;
  label: string;
  dotClass?: string;
}

interface RoundedSelectFieldProps {
  value: string;
  options: RoundedSelectOption[];
  onChange: (value: string) => void;
  modalTitle?: string;
  placeholder?: string;
  triggerClassName?: string;
  ariaLabel?: string;
}

export const RoundedSelectField: React.FC<RoundedSelectFieldProps> = ({
  value,
  options,
  onChange,
  modalTitle = 'Оберіть варіант',
  placeholder = 'Оберіть...',
  triggerClassName = '',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  useBodyScrollLock(open);

  const selectedOption = options.find((o) => o.value === value);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel || modalTitle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex items-center justify-between gap-2 text-left transition-colors ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selectedOption?.dotClass && (
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedOption.dotClass}`}
            />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown className="w-4 h-4 text-stone-400 dark:text-stone-500 shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={() => setOpen(false)}
        >
          <div
            role="listbox"
            aria-label={modalTitle}
            className="w-full max-w-sm bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                {modalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Закрити"
                className="min-w-[38px] min-h-[38px] -mr-1.5 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 overflow-y-auto overscroll-contain space-y-1">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full min-h-[48px] px-4 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-all ${
                      isSelected
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/80 font-semibold'
                        : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 border border-transparent font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {opt.dotClass && (
                        <span
                          className={`w-3 h-3 rounded-full shrink-0 ${opt.dotClass}`}
                        />
                      )}
                      <span className="text-sm sm:text-base truncate">
                        {opt.label}
                      </span>
                    </span>

                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-stone-300 dark:border-stone-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
