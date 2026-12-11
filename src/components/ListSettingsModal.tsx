import React, { useState, useEffect } from 'react';
import { X, Users, Trash2, Check, Copy } from 'lucide-react';
import {
  ShoppingList,
  ListColorKey,
  LIST_COLORS,
  FAMILY_ROLE_PRESETS,
} from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface ListSettingsModalProps {
  isOpen: boolean;
  editingList: ShoppingList | null;
  onClose: () => void;
  onSave: (data: {
    title: string;
    color: ListColorKey;
    isSharedWithFamily: boolean;
    familyTags: string[];
  }) => Promise<void>;
  onDelete?: (listId: string) => Promise<void>;
}

export const ListSettingsModal: React.FC<ListSettingsModalProps> = ({
  isOpen,
  editingList,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [color, setColor] = useState<ListColorKey>('amber');
  const [isSharedWithFamily, setIsSharedWithFamily] = useState(true);
  const [familyTags, setFamilyTags] = useState<string[]>(['Чоловік']);
  const [customTag, setCustomTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (editingList) {
      setTitle(editingList.title);
      setColor(editingList.color);
      setIsSharedWithFamily(editingList.isSharedWithFamily);
      setFamilyTags(editingList.familyTags);
    } else {
      setTitle('');
      setColor('amber');
      setIsSharedWithFamily(true);
      setFamilyTags(['Чоловік']);
    }
    setCustomTag('');
    setCopiedCode(false);
  }, [editingList, isOpen]);

  if (!isOpen) return null;

  const toggleFamilyTag = (tag: string) => {
    setFamilyTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= 10) return prev;
      return [...prev, tag];
    });
  };

  const handleAddCustomTag = () => {
    const clean = customTag.trim().slice(0, 40);
    if (!clean || familyTags.includes(clean) || familyTags.length >= 10) return;
    setFamilyTags((prev) => [...prev, clean]);
    setCustomTag('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim().slice(0, 80),
        color,
        isSharedWithFamily,
        familyTags: isSharedWithFamily ? familyTags.slice(0, 10) : [],
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {editingList ? 'Налаштування списку' : 'Новий список покупок'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Закрити"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* List Title */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
              Назва списку *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Наприклад: АТБ на тиждень, Сільпо, Дача..."
              className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* List Color */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-2">
              Колір списку
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(LIST_COLORS) as ListColorKey[]).map((key) => {
                const theme = LIST_COLORS[key];
                const isSelected = color === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    className={`h-11 px-3 rounded-xl border flex items-center gap-2 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                      isSelected
                        ? `${theme.borderClass} ${theme.softBgClass} ring-2 ring-amber-500/40 font-semibold text-stone-900 dark:text-stone-100`
                        : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full shrink-0 ${theme.dotClass}`}
                    />
                    <span className="truncate">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Family Access Settings */}
          <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-amber-600" />
                <div>
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                    Доступ для сім’ї
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Спільне редагування та оновлення в реальному часі
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSharedWithFamily((prev) => !prev)}
                className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center ${
                  isSharedWithFamily
                    ? 'bg-amber-600 justify-end'
                    : 'bg-stone-300 dark:bg-stone-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            {isSharedWithFamily && (
              <div className="pt-2 space-y-3 border-t border-stone-200 dark:border-stone-700/60">
                <p className="text-xs text-stone-600 dark:text-stone-300 font-medium">
                  Кому відкрито доступ до цього списку:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {FAMILY_ROLE_PRESETS.map((role) => {
                    const active = familyTags.includes(role);
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleFamilyTag(role)}
                        className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-amber-600 text-white'
                            : 'bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {role}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    placeholder="Додати ім’я (напр. Андрій)..."
                    className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTag}
                    className="h-9 px-3 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Додати
                  </button>
                </div>

                {editingList && (
                  <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Код приєднання для іншого акаунту:
                      </p>
                      <p className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 truncate">
                        {editingList.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(editingList.id);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white dark:bg-stone-800 border border-amber-300 dark:border-amber-700 text-xs font-medium flex items-center gap-1.5 shrink-0"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Скопійовано</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Код</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-200 dark:border-stone-800">
            {editingList && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(editingList.id);
                  onClose();
                }}
                className="h-11 px-3.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>Видалити</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap shrink-0"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-11 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {saving
                  ? 'Збереження...'
                  : editingList
                    ? 'Зберегти зміни'
                    : 'Створити список'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
