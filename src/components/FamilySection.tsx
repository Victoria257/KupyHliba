import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Users,
  Copy,
  Check,
  Link2,
  Lock,
  Unlock,
  Settings,
  Tags,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  GripVertical,
  Smartphone,
  Sun,
  Moon,
  AlertTriangle,
  X,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import {
  ShoppingList,
  FamilyContact,
  LIST_COLORS,
  CategoryMeta,
  CATEGORY_COLOR_PRESETS,
  CATEGORIES,
  WidgetSettings,
  FabPosition,
} from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { RoundedSelectField } from './RoundedSelectField';

type SettingsSubSection = 'categories' | 'family' | 'widget';

interface FamilySectionProps {
  lists: ShoppingList[];
  categories: CategoryMeta[];
  familyContacts?: FamilyContact[];
  currentUserId?: string;
  onUpdateCategories: (nextCategories: CategoryMeta[]) => void;
  onJoinListByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onOpenListSettings: (list: ShoppingList) => void;
  onRenameContact?: (contactUid: string, nextName: string) => Promise<void>;
  onDeleteContact?: (contactUid: string) => Promise<void>;
  widgetSettings: WidgetSettings;
  onUpdateWidgetSettings: (next: WidgetSettings) => void;
  fabPosition: FabPosition;
  onUpdateFabPosition: (pos: FabPosition) => void;
  resetSignal?: number;
  initialSubSection?: SettingsSubSection | null;
  openWidgetSignal?: number;
  onClearInitialSubSection?: () => void;
}

export const FamilySection: React.FC<FamilySectionProps> = ({
  lists,
  categories,
  familyContacts = [],
  currentUserId,
  onUpdateCategories,
  onJoinListByCode,
  onOpenListSettings,
  onRenameContact,
  onDeleteContact,
  widgetSettings,
  onUpdateWidgetSettings,
  fabPosition,
  onUpdateFabPosition,
  resetSignal = 0,
  initialSubSection = null,
  openWidgetSignal = 0,
  onClearInitialSubSection,
}) => {
  const [activeSubSection, setActiveSubSection] =
    useState<SettingsSubSection | null>(initialSubSection);

  useEffect(() => {
    if (resetSignal > 0) {
      setActiveSubSection(null);
    }
  }, [resetSignal]);

  const lastHandledWidgetSignalRef = useRef(0);
  const onClearInitialSubSectionRef = useRef(onClearInitialSubSection);
  onClearInitialSubSectionRef.current = onClearInitialSubSection;

  useEffect(() => {
    if (openWidgetSignal === 0) {
      lastHandledWidgetSignalRef.current = 0;
      return;
    }
    if (openWidgetSignal !== lastHandledWidgetSignalRef.current) {
      lastHandledWidgetSignalRef.current = openWidgetSignal;
      setActiveSubSection('widget');
      onClearInitialSubSectionRef.current?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [openWidgetSignal]);

  const openSubSection = (sub: SettingsSubSection) => {
    setActiveSubSection(sub);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Category management state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColorIdx, setNewCategoryColorIdx] = useState(0);
  const [editingCatKey, setEditingCatKey] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatColorIdx, setEditingCatColorIdx] = useState(0);
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<CategoryMeta | null>(
    null
  );

  useBodyScrollLock(Boolean(confirmDeleteCat));

  // Drag-and-drop reorder state (pointer-based for Android touch + desktop)
  const [draggingCatKey, setDraggingCatKey] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<CategoryMeta[] | null>(null);
  const dragOrderRef = useRef<CategoryMeta[] | null>(null);
  const draggingKeyRef = useRef<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Family join state
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingContactUid, setEditingContactUid] = useState<string | null>(
    null
  );
  const [editingContactName, setEditingContactName] = useState('');

  const displayedCategories = dragOrder ?? categories;

  const finishCategoryDrag = useCallback(() => {
    const activeKey = draggingKeyRef.current;
    const finalOrder = dragOrderRef.current;
    draggingKeyRef.current = null;
    dragOrderRef.current = null;
    setDraggingCatKey(null);
    setDragOrder(null);

    if (activeKey && finalOrder) {
      const prevKeys = categories.map((c) => c.key).join('|');
      const nextKeys = finalOrder.map((c) => c.key).join('|');
      if (prevKeys !== nextKeys) {
        onUpdateCategories(finalOrder);
      }
    }
  }, [categories, onUpdateCategories]);

  useEffect(() => {
    if (!draggingCatKey) return;

    const handlePointerMove = (e: PointerEvent) => {
      const activeKey = draggingKeyRef.current;
      const currentOrder = dragOrderRef.current;
      if (!activeKey || !currentOrder) return;

      const currentIdx = currentOrder.findIndex((c) => c.key === activeKey);
      if (currentIdx === -1) return;

      const pointerY = e.clientY;
      let targetIdx = currentIdx;

      if (currentIdx > 0) {
        const prevCat = currentOrder[currentIdx - 1];
        const prevEl = rowRefs.current[prevCat.key];
        if (prevEl) {
          const rect = prevEl.getBoundingClientRect();
          if (pointerY < rect.top + rect.height * 0.5) {
            targetIdx = currentIdx - 1;
          }
        }
      }

      if (targetIdx === currentIdx && currentIdx < currentOrder.length - 1) {
        const nextCat = currentOrder[currentIdx + 1];
        const nextEl = rowRefs.current[nextCat.key];
        if (nextEl) {
          const rect = nextEl.getBoundingClientRect();
          if (pointerY > rect.top + rect.height * 0.5) {
            targetIdx = currentIdx + 1;
          }
        }
      }

      if (targetIdx !== currentIdx) {
        const nextOrder = [...currentOrder];
        const [moved] = nextOrder.splice(currentIdx, 1);
        nextOrder.splice(targetIdx, 0, moved);
        dragOrderRef.current = nextOrder;
        setDragOrder(nextOrder);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (draggingKeyRef.current) {
        e.preventDefault();
      }
    };

    const handlePointerEnd = () => {
      finishCategoryDrag();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [draggingCatKey, finishCategoryDrag]);

  const startCategoryDrag = (
    e: React.PointerEvent<HTMLElement>,
    catKey: string
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (editingCatKey) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if pointer capture is unavailable
    }
    const initialOrder = [...categories];
    draggingKeyRef.current = catKey;
    dragOrderRef.current = initialOrder;
    setDraggingCatKey(catKey);
    setDragOrder(initialOrder);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim().slice(0, 40);
    if (!clean) return;
    const preset =
      CATEGORY_COLOR_PRESETS[newCategoryColorIdx] || CATEGORY_COLOR_PRESETS[0];
    const newKey = `cat_${Date.now()}`;
    const newCat: CategoryMeta = {
      key: newKey,
      label: clean,
      shortLabel: clean,
      headerBgClass: preset.headerBgClass,
      headerTextClass: preset.headerTextClass,
      keywords: [],
    };
    onUpdateCategories([...categories, newCat]);
    setNewCategoryName('');
    setNewCategoryColorIdx(
      (newCategoryColorIdx + 1) % CATEGORY_COLOR_PRESETS.length
    );
  };

  const startEditingCategory = (cat: CategoryMeta) => {
    setEditingCatKey(cat.key);
    setEditingCatName(cat.label);
    const foundIdx = CATEGORY_COLOR_PRESETS.findIndex(
      (p) => p.headerBgClass === cat.headerBgClass
    );
    setEditingCatColorIdx(foundIdx >= 0 ? foundIdx : 0);
  };

  const saveEditedCategory = (key: string) => {
    const clean = editingCatName.trim().slice(0, 40);
    if (!clean) return;
    const preset =
      CATEGORY_COLOR_PRESETS[editingCatColorIdx] || CATEGORY_COLOR_PRESETS[0];
    const updated = categories.map((c) =>
      c.key === key
        ? {
            ...c,
            label: clean,
            shortLabel: clean,
            headerBgClass: preset.headerBgClass,
            headerTextClass: preset.headerTextClass,
          }
        : c
    );
    onUpdateCategories(updated);
    setEditingCatKey(null);
  };

  const handleDeleteCategory = (key: string) => {
    if (categories.length <= 1) return;
    onUpdateCategories(categories.filter((c) => c.key !== key));
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setStatusMsg(null);
    try {
      const res = await onJoinListByCode(joinCode.trim());
      setStatusMsg({ ok: res.ok, text: res.message });
      if (res.ok) setJoinCode('');
    } finally {
      setJoining(false);
    }
  };

  const subSectionTitle =
    activeSubSection === 'categories'
      ? 'Категорії товарів'
      : activeSubSection === 'family'
      ? 'Сімейний доступ'
      : 'Налаштування віджету';

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-full overflow-x-clip">
      {activeSubSection === null ? (
        <>
          {/* Settings Top-Level Menu Header */}
          <div className="rounded-3xl p-4 sm:p-6 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
                  Налаштування
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-0.5">
                  Оберіть потрібний розділ для керування додатком
                </p>
              </div>
            </div>
          </div>

          {/* 3-Item Settings Navigation List */}
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800 overflow-hidden">
            <button
              type="button"
              onClick={() => openSubSection('categories')}
              className="w-full min-h-[72px] px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800/60 active:bg-stone-100 dark:active:bg-stone-800 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Tags className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                    Категорії товарів
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate tabular-nums">
                    Назви, кольори та порядок · {categories.length}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-stone-400 dark:text-stone-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openSubSection('family')}
              className="w-full min-h-[72px] px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800/60 active:bg-stone-100 dark:active:bg-stone-800 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                    Сімейний доступ
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                    Приєднання за кодом
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-stone-400 dark:text-stone-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openSubSection('widget')}
              className="w-full min-h-[72px] px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800/60 active:bg-stone-100 dark:active:bg-stone-800 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                    Налаштування віджету
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-stone-400 dark:text-stone-500 shrink-0" />
            </button>
          </div>

          {/* Fixed '+' Button Alignment Setting */}
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                  Розташування кнопки «+»
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Фіксована позиція кнопки додавання товару
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-stone-100 dark:bg-stone-800">
              {(
                [
                  { value: 'left', label: 'Зліва' },
                  { value: 'center', label: 'По центру' },
                  { value: 'right', label: 'Справа' },
                ] as Array<{ value: FabPosition; label: string }>
              ).map((option) => {
                const active = fabPosition === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onUpdateFabPosition(option.value)}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Sub-section Header with Back Navigation */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveSubSection(null);
                onClearInitialSubSection?.();
              }}
              className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Назад</span>
            </button>
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 truncate">
              {subSectionTitle}
            </h2>
          </div>

          {/* SUB-SECTION 1: Категорії товарів */}
          {activeSubSection === 'categories' && (
            <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-4 sm:space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Tags className="w-5 h-5 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Керування категоріями
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Натисніть і потягніть категорію, щоб змінити порядок, або редагуйте назви
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onUpdateCategories(CATEGORIES)}
                  title="Повернути стандартні категорії"
                  className="min-h-[40px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-medium text-stone-600 dark:text-stone-300 flex items-center gap-1.5 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Скинути</span>
                </button>
              </div>

              {/* Add New Category Form */}
              <form
                onSubmit={handleAddCategory}
                className="p-3.5 sm:p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/70 space-y-3"
              >
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Додати нову категорію
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    maxLength={40}
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Назва категорії (напр. Косметика, Дача)..."
                    className="w-full sm:flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                  />
                  <div className="flex flex-wrap items-center gap-2 py-1">
                    {CATEGORY_COLOR_PRESETS.map((preset, idx) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => setNewCategoryColorIdx(idx)}
                        title={preset.name}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform shrink-0 ${
                          preset.dotClass
                        } ${
                          newCategoryColorIdx === idx
                            ? 'ring-2 ring-offset-2 ring-stone-900 dark:ring-white scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={!newCategoryName.trim()}
                    className="h-11 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Додати категорію</span>
                  </button>
                </div>
              </form>

              {/* Existing Categories List with Drag Reorder, Rename & Color Picker */}
              <div className="divide-y divide-stone-100 dark:divide-stone-800 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden">
                {displayedCategories.map((cat) => {
                  const isEditing = editingCatKey === cat.key;
                  const isDragging = draggingCatKey === cat.key;
                  return (
                    <div
                      key={cat.key}
                      ref={(el) => {
                        rowRefs.current[cat.key] = el;
                      }}
                      className={`p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
                        isDragging
                          ? 'bg-amber-50 dark:bg-amber-950/60 ring-2 ring-inset ring-amber-500 shadow-md scale-[1.01] relative z-10'
                          : 'bg-white dark:bg-stone-900'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 min-w-0">
                          <input
                            type="text"
                            maxLength={40}
                            autoFocus
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="w-full sm:flex-1 min-w-0 h-10 px-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                          />
                          <div className="flex flex-wrap items-center gap-2 py-0.5">
                            {CATEGORY_COLOR_PRESETS.map((preset, idx) => (
                              <button
                                key={preset.name}
                                type="button"
                                onClick={() => setEditingCatColorIdx(idx)}
                                className={`w-6 h-6 rounded-full shrink-0 ${preset.dotClass} ${
                                  editingCatColorIdx === idx
                                    ? 'ring-2 ring-offset-2 ring-stone-900 dark:ring-white'
                                    : 'opacity-65'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => saveEditedCategory(cat.key)}
                              className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Зберегти
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCatKey(null)}
                              className="min-h-[40px] px-3 rounded-xl border border-stone-300 dark:border-stone-700 text-xs"
                            >
                              Скасувати
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 w-full min-w-0">
                          <div
                            onPointerDown={(e) => startCategoryDrag(e, cat.key)}
                            title="Потягніть, щоб перемістити категорію"
                            className="flex items-center gap-1.5 min-w-0 py-1 pr-2 touch-none select-none cursor-grab active:cursor-grabbing"
                          >
                            <GripVertical className="w-4 h-4 text-stone-400 dark:text-stone-500 shrink-0" />
                            <span
                              className={`px-3 py-1 rounded-lg text-xs font-bold border truncate ${cat.headerBgClass} ${cat.headerTextClass}`}
                            >
                              {cat.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditingCategory(cat)}
                              className="min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5 shrink-0" />
                              <span>Змінити</span>
                            </button>
                            {categories.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCat(cat)}
                                aria-label="Видалити категорію"
                                className="min-w-[40px] min-h-[40px] rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-SECTION 2: Сімейний доступ */}
          {activeSubSection === 'family' && (
            <div className="space-y-5 sm:space-y-6">
              {/* Join a family member's list by code */}
              <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <Link2 className="w-5 h-5 text-amber-600 shrink-0" />
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Приєднатися до сімейного списку за кодом
                  </h3>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Якщо інший член сім’ї надіслав вам код свого списку, введіть його нижче, щоб список з’явився у вашому додатку:
                </p>

                <form
                  onSubmit={handleJoinSubmit}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Вставте код списку..."
                    className="w-full sm:flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm font-mono text-stone-900 dark:text-stone-100"
                  />
                  <button
                    type="submit"
                    disabled={joining || !joinCode.trim()}
                    className="h-11 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {joining ? 'Підключення...' : 'Приєднати список'}
                  </button>
                </form>

                {statusMsg && (
                  <p
                    className={`text-xs font-medium ${
                      statusMsg.ok ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {statusMsg.text}
                  </p>
                )}
              </div>

              {/* Saved Family Contacts for Instant Sharing */}
              <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Збережені люди для швидкого доступу
                  </h3>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Усі, з ким ви вже ділилися хоча б раз, зберігаються тут. При створенні нового списку просто відмітьте потрібних людей — вони побачать його одразу без кодів.
                </p>

                {familyContacts.length === 0 ? (
                  <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/60 text-xs text-stone-500 dark:text-stone-400">
                    Поки що тут порожньо. Після першого підключення списку за кодом людина з’явиться у цьому списку автоматично.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-stone-800 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden">
                    {familyContacts.map((contact) => {
                      const isEditing =
                        editingContactUid === contact.contactUid;
                      return (
                        <div
                          key={contact.contactUid}
                          className="p-3 sm:p-3.5 flex items-center justify-between gap-2.5 bg-white dark:bg-stone-900"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex flex-wrap items-center gap-2 min-w-0">
                              <input
                                type="text"
                                maxLength={80}
                                autoFocus
                                value={editingContactName}
                                onChange={(e) =>
                                  setEditingContactName(e.target.value)
                                }
                                placeholder="Ім’я контакту..."
                                className="flex-1 min-w-[140px] h-9 px-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const clean = editingContactName.trim();
                                  if (clean && onRenameContact) {
                                    await onRenameContact(
                                      contact.contactUid,
                                      clean
                                    );
                                  }
                                  setEditingContactUid(null);
                                }}
                                className="h-9 px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold shrink-0"
                              >
                                Зберегти
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingContactUid(null)}
                                className="h-9 px-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs shrink-0"
                              >
                                Скасувати
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <span className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center text-xs font-bold shrink-0">
                                  {contact.name.slice(0, 1).toUpperCase()}
                                </span>
                                <span className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                                  {contact.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {onRenameContact && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingContactUid(contact.contactUid);
                                      setEditingContactName(contact.name);
                                    }}
                                    className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Змінити</span>
                                  </button>
                                )}
                                {onDeleteContact && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void onDeleteContact(contact.contactUid)
                                    }
                                    aria-label="Видалити контакт"
                                    className="min-w-[36px] min-h-[36px] rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Lists Family Access Overview */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <Users className="w-4 h-4 text-amber-600 shrink-0" />
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Сімейний доступ до ваших списків покупок
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {lists.map((list) => {
                    const theme = LIST_COLORS[list.color] || LIST_COLORS.amber;
                    const memberNames = (list.memberIds || [])
                      .filter((id) => id && id !== currentUserId)
                      .map((id) => {
                        if (id === list.ownerId && list.ownerName) {
                          return list.ownerName;
                        }
                        return (
                          familyContacts.find((c) => c.contactUid === id)
                            ?.name || 'Учасник'
                        );
                      });
                    const accessSummary =
                      memberNames.length > 0
                        ? memberNames.join(', ')
                        : list.familyTags.length > 0
                          ? list.familyTags.join(', ')
                          : 'Відкрито за кодом';
                    return (
                      <div
                        key={list.id}
                        className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`w-3.5 h-3.5 rounded-full shrink-0 mt-1 ${theme.dotClass}`}
                            />
                            <div className="min-w-0 flex-1">
                              <h4 className="text-base font-bold text-stone-900 dark:text-stone-100 break-words">
                                {list.title}
                              </h4>
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                {list.isSharedWithFamily ? (
                                  <>
                                    <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="break-words">
                                      Спільний доступ: {accessSummary}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                    <span>Особистий список</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenListSettings(list)}
                            className="min-h-[40px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Settings className="w-3.5 h-3.5" />
                            <span>Змінити</span>
                          </button>
                        </div>

                        {list.isSharedWithFamily && (
                          <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/60 flex flex-wrap items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <span className="block text-[11px] text-stone-500">
                                Код списку для сім’ї:
                              </span>
                              <span className="text-xs font-mono font-semibold text-stone-800 dark:text-stone-200 truncate block">
                                {list.id}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(list.id);
                                setCopiedId(list.id);
                                setTimeout(() => setCopiedId(null), 2000);
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs font-medium flex items-center gap-1.5 shrink-0"
                            >
                              {copiedId === list.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-600">Скопійовано</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Копіювати</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SUB-SECTION 3: Налаштування віджету */}
          {activeSubSection === 'widget' && (
            <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-5">
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Віджет на робочий стіл
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Додайте віджет «КупиХліба» на головний екран телефону. Його можна вільно розтягувати пальцями до будь-якого розміру, налаштовувати прозорість та шрифт.
                  </p>
                </div>
              </div>

              {/* Live Widget Preview at TOP */}
              <div className="space-y-2 [overflow-anchor:none]">
                <span className="block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Зразок віджету:
                </span>
                <div className="rounded-3xl p-3.5 sm:p-5 bg-gradient-to-br from-amber-200/70 via-stone-200/60 to-emerald-200/60 dark:from-stone-800 dark:via-amber-950/50 dark:to-stone-900 border border-stone-200/80 dark:border-stone-700">
                  <div
                    className="max-w-md mx-auto rounded-[22px] border border-stone-500/20 shadow-sm overflow-hidden transition-all"
                    style={{
                      fontFamily:
                        'Roboto, "Noto Sans", "Segoe UI", Arial, sans-serif',
                      backgroundColor:
                        widgetSettings.theme === 'dark'
                          ? `rgba(28, 25, 23, ${widgetSettings.opacity / 100})`
                          : `rgba(252, 251, 248, ${widgetSettings.opacity / 100})`,
                      color:
                        widgetSettings.theme === 'dark'
                          ? '#F5F5F4'
                          : '#1C1917',
                    }}
                  >
                    <div className="p-3 space-y-2">
                      {/* Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src="/pwa-192x192.png"
                            alt="КупиХліба"
                            className="w-9 h-9 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div
                              className="font-bold leading-tight truncate"
                              style={{
                                fontSize: `${Math.max(14, Math.min(20, widgetSettings.fontSizeSp + 1))}px`,
                              }}
                            >
                              КупиХліба
                            </div>
                            <div
                              className="truncate"
                              style={{
                                fontSize: '11px',
                                fontWeight: 400,
                                color:
                                  widgetSettings.theme === 'dark'
                                    ? '#A8A29E'
                                    : '#78716C',
                              }}
                            >
                              Списки покупок
                            </div>
                          </div>
                        </div>
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            widgetSettings.theme === 'dark'
                              ? 'bg-stone-800 text-stone-300'
                              : 'bg-stone-200/80 text-stone-600'
                          }`}
                        >
                          <Settings className="w-4 h-4" />
                        </span>
                      </div>

                      {/* List Selector Pill + Progress */}
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-500/15">
                        <div
                          className={`px-2.5 py-1.5 rounded-xl border font-bold flex items-center gap-1.5 min-w-0 truncate ${
                            widgetSettings.theme === 'dark'
                              ? 'bg-stone-800/90 border-stone-700'
                              : 'bg-[#F3ECE0] border-[#E2D6C3]'
                          }`}
                          style={{ fontSize: '13px' }}
                        >
                          <Users className="w-3.5 h-3.5 opacity-70 shrink-0" />
                          <span className="truncate">Родина</span>
                          <span className="opacity-60">▾</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="w-8 h-8 rounded-full border-[2.5px] border-emerald-600 font-bold flex items-center justify-center"
                            style={{
                              fontSize: '9px',
                              fontVariantNumeric: 'tabular-nums',
                              color:
                                widgetSettings.theme === 'dark'
                                  ? '#4ADE80'
                                  : '#15803D',
                            }}
                          >
                            25%
                          </span>
                          <span
                            className="font-bold"
                            style={{
                              fontSize: '11px',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            1 з 4 куплено
                          </span>
                        </div>
                      </div>

                      {/* Framed Category Sections matching Android Widget */}
                      <div className="space-y-1.5">
                        {/* Section 1: Продукти */}
                        <div
                          className="rounded-xl border overflow-hidden"
                          style={{
                            borderColor:
                              widgetSettings.theme === 'dark'
                                ? 'rgba(168, 162, 158, 0.25)'
                                : 'rgba(120, 113, 108, 0.22)',
                            backgroundColor:
                              widgetSettings.theme === 'dark'
                                ? 'rgba(255, 255, 255, 0.04)'
                                : 'rgba(255, 255, 255, 0.45)',
                          }}
                        >
                          <div
                            className="px-2.5 pt-1.5 pb-0.5 flex items-center gap-1.5 font-bold"
                            style={{
                              fontSize: '10px',
                              color:
                                widgetSettings.theme === 'dark'
                                  ? '#A8A29E'
                                  : '#78716C',
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: '#F59E0B' }}
                            />
                            <span className="truncate">Продукти</span>
                          </div>

                          {[
                            { name: 'Хліб на заквасці', qty: '1 шт' },
                            { name: 'Масло 82.5%', qty: '2 пач' },
                          ].map((sample, idx) => (
                            <div
                              key={sample.name}
                              className={`flex items-center justify-between gap-2 px-2 py-1.5 ${
                                idx > 0
                                  ? widgetSettings.theme === 'dark'
                                    ? 'border-t border-white/10'
                                    : 'border-t border-stone-500/10'
                                  : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-4 h-4 rounded-sm border border-stone-400/80 shrink-0" />
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: '#F59E0B' }}
                                />
                                <span
                                  className="font-normal truncate"
                                  style={{
                                    fontSize: `${widgetSettings.fontSizeSp}px`,
                                  }}
                                >
                                  {sample.name}
                                </span>
                              </div>
                              <span
                                className="font-normal shrink-0"
                                style={{
                                  fontSize: `${Math.max(10, widgetSettings.fontSizeSp - 2)}px`,
                                  color:
                                    widgetSettings.theme === 'dark'
                                      ? '#D6D3D1'
                                      : '#57534E',
                                }}
                              >
                                {sample.qty}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Section 2: Хімія */}
                        <div
                          className="rounded-xl border overflow-hidden"
                          style={{
                            borderColor:
                              widgetSettings.theme === 'dark'
                                ? 'rgba(168, 162, 158, 0.25)'
                                : 'rgba(120, 113, 108, 0.22)',
                            backgroundColor:
                              widgetSettings.theme === 'dark'
                                ? 'rgba(255, 255, 255, 0.04)'
                                : 'rgba(255, 255, 255, 0.45)',
                          }}
                        >
                          <div
                            className="px-2.5 pt-1.5 pb-0.5 flex items-center gap-1.5 font-bold"
                            style={{
                              fontSize: '10px',
                              color:
                                widgetSettings.theme === 'dark'
                                  ? '#A8A29E'
                                  : '#78716C',
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: '#0EA5E9' }}
                            />
                            <span className="truncate">Хімія</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-4 h-4 rounded-sm border border-stone-400/80 shrink-0" />
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: '#0EA5E9' }}
                              />
                              <span
                                className="font-normal truncate"
                                style={{
                                  fontSize: `${widgetSettings.fontSizeSp}px`,
                                }}
                              >
                                Губки для посуду
                              </span>
                            </div>
                            <span
                              className="font-normal shrink-0"
                              style={{
                                fontSize: `${Math.max(10, widgetSettings.fontSizeSp - 2)}px`,
                                color:
                                  widgetSettings.theme === 'dark'
                                    ? '#D6D3D1'
                                    : '#57534E',
                              }}
                            >
                              1 уп
                            </span>
                          </div>
                        </div>

                        {/* Section 3: Куплено (Gray Frame when showCompleted) */}
                        {widgetSettings.showCompleted && (
                          <div
                            className="rounded-xl border overflow-hidden"
                            style={{
                              borderColor:
                                widgetSettings.theme === 'dark'
                                  ? 'rgba(168, 162, 158, 0.2)'
                                  : 'rgba(120, 113, 108, 0.22)',
                              backgroundColor:
                                widgetSettings.theme === 'dark'
                                  ? 'rgba(87, 83, 78, 0.28)'
                                  : 'rgba(120, 113, 108, 0.14)',
                            }}
                          >
                            <div
                              className="px-2.5 pt-1.5 pb-0.5 font-bold"
                              style={{
                                fontSize: '10px',
                                color:
                                  widgetSettings.theme === 'dark'
                                    ? '#A8A29E'
                                    : '#78716C',
                              }}
                            >
                              Куплено
                            </div>
                            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-4 h-4 rounded-sm bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                  <Check className="w-3 h-3" />
                                </span>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: '#A8A29E' }}
                                />
                                <span
                                  className="font-normal line-through truncate"
                                  style={{
                                    fontSize: `${widgetSettings.fontSizeSp}px`,
                                    color:
                                      widgetSettings.theme === 'dark'
                                        ? '#A8A29E'
                                        : '#78716C',
                                  }}
                                >
                                  Молоко
                                </span>
                              </div>
                              <span
                                className="font-normal line-through shrink-0"
                                style={{
                                  fontSize: `${Math.max(10, widgetSettings.fontSizeSp - 2)}px`,
                                  color:
                                    widgetSettings.theme === 'dark'
                                      ? '#A8A29E'
                                      : '#78716C',
                                }}
                              >
                                1 л
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer */}
                    <div
                      className="px-3 py-2 space-y-1 border-t border-stone-500/15"
                      style={{
                        backgroundColor:
                          widgetSettings.theme === 'dark'
                            ? `rgba(38, 35, 32, ${widgetSettings.opacity / 100})`
                            : `rgba(244, 237, 225, ${widgetSettings.opacity / 100})`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold"
                          style={{ fontSize: '13px' }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Додати товар</span>
                        </div>
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            widgetSettings.theme === 'dark'
                              ? 'bg-stone-800 text-stone-300'
                              : 'bg-white/80 border border-stone-300/70 text-stone-600'
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-bold opacity-85"
                          style={{ fontSize: '12px' }}
                        >
                          Усі списки →
                        </span>
                        <span
                          className="font-normal opacity-65"
                          style={{
                            fontSize: '10px',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          Оновлено 12:30
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Widget Settings Controls */}
              <div className="space-y-4 [overflow-anchor:auto]">
                {/* Opacity slider */}
                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/70 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Непрозорість фону
                    </span>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                      {widgetSettings.opacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={widgetSettings.opacity}
                    onChange={(e) =>
                      onUpdateWidgetSettings({
                        ...widgetSettings,
                        opacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-stone-500">
                    <span>Прозорий (0%)</span>
                    <span>Щільний (100%)</span>
                  </div>
                </div>

                {/* Font size slider */}
                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/70 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Розмір шрифту
                    </span>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                      {widgetSettings.fontSizeSp} sp
                    </span>
                  </div>
                  <input
                    type="range"
                    min={11}
                    max={24}
                    step={1}
                    value={widgetSettings.fontSizeSp}
                    onChange={(e) =>
                      onUpdateWidgetSettings({
                        ...widgetSettings,
                        fontSizeSp: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-stone-500">
                    <span>Дрібний (11)</span>
                    <span>Великий (24)</span>
                  </div>
                </div>

                {/* Theme + List to show */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                      Тема віджета
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWidgetSettings({
                            ...widgetSettings,
                            theme: 'light',
                          })
                        }
                        className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          widgetSettings.theme === 'light'
                            ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>Світла</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWidgetSettings({
                            ...widgetSettings,
                            theme: 'dark',
                          })
                        }
                        className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          widgetSettings.theme === 'dark'
                            ? 'bg-stone-900 text-white shadow-xs'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Темна</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                      Що показувати у віджеті
                    </span>
                    <RoundedSelectField
                      value={widgetSettings.pinnedListId}
                      onChange={(val) =>
                        onUpdateWidgetSettings({
                          ...widgetSettings,
                          pinnedListId: val,
                        })
                      }
                      modalTitle="Список для віджета"
                      options={[
                        { value: 'ACTIVE', label: 'Поточний відкритий' },
                        { value: 'ALL', label: 'Загальний список' },
                        ...lists.map((l) => ({
                          value: l.id,
                          label: l.title,
                          dotClass: LIST_COLORS[l.color]?.dotClass,
                        })),
                      ]}
                      triggerClassName="w-full h-11 px-3 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>

                {/* Toggle: show completed items on widget */}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetSettings({
                      ...widgetSettings,
                      showCompleted: !widgetSettings.showCompleted,
                    })
                  }
                  className="w-full min-h-[56px] p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/70 flex items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                      Показувати куплені (викреслені) на віджеті
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      Викреслені товари будуть відображатися знизу списку
                    </p>
                  </div>
                  <span
                    className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 ${
                      widgetSettings.showCompleted
                        ? 'bg-amber-600 justify-end'
                        : 'bg-stone-300 dark:bg-stone-700 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Category Deletion Confirmation Modal */}
      {confirmDeleteCat && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={() => setConfirmDeleteCat(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4 shadow-2xl overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                  Видалити категорію?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteCat(null)}
                aria-label="Закрити"
                className="min-w-[40px] min-h-[40px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              Ви впевнені, що хочете видалити категорію{' '}
              <span className="font-bold text-stone-900 dark:text-stone-100">
                «{confirmDeleteCat.label}»
              </span>
              ? Товари з неї залишаться в списку в розділі «Інше».
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteCat(null)}
                className="h-11 rounded-2xl border border-stone-300 dark:border-stone-700 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => {
                  const keyToDelete = confirmDeleteCat.key;
                  setConfirmDeleteCat(null);
                  handleDeleteCategory(keyToDelete);
                }}
                className="h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Так, видалити
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
