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
} from 'lucide-react';
import {
  ShoppingList,
  LIST_COLORS,
  CategoryMeta,
  CATEGORY_COLOR_PRESETS,
  CATEGORIES,
} from '../types';

interface FamilySectionProps {
  lists: ShoppingList[];
  categories: CategoryMeta[];
  onUpdateCategories: (nextCategories: CategoryMeta[]) => void;
  onJoinListByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onOpenListSettings: (list: ShoppingList) => void;
}

export const FamilySection: React.FC<FamilySectionProps> = ({
  lists,
  categories,
  onUpdateCategories,
  onJoinListByCode,
  onOpenListSettings,
}) => {
  // Category management state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColorIdx, setNewCategoryColorIdx] = useState(0);
  const [editingCatKey, setEditingCatKey] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatColorIdx, setEditingCatColorIdx] = useState(0);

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

      // Check row above with slight hysteresis to avoid jitter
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

      // Check row below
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
      // Prevent page scroll while actively dragging a category row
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

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-full overflow-x-hidden">
      {/* Header Banner */}
      <div className="rounded-3xl p-4 sm:p-6 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 break-words">
              Налаштування категорій та сімейного доступу
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1 max-w-2xl">
              Додавайте власні категорії товарів, змінюйте їхні назви та кольори, а також керуйте спільним доступом до списків покупок для сім’ї.
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 1: Category Management (Add, Reorder & Rename Categories) */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Tags className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Категорії товарів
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
            className="h-9 px-3 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-medium text-stone-600 dark:text-stone-300 flex items-center gap-1.5 shrink-0"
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
                        className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Зберегти
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatKey(null)}
                        className="h-9 px-3 rounded-xl border border-stone-300 dark:border-stone-700 text-xs"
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
                        className="h-9 px-2.5 sm:px-3 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                        <span>Змінити</span>
                      </button>
                      {categories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.key)}
                          aria-label="Видалити категорію"
                          className="min-w-[36px] min-h-[36px] rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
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

      {/* SECTION 2: Join a family member's list by code */}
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

      {/* SECTION 3: Lists Family Access Overview */}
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
                              Спільний доступ:{' '}
                              {list.familyTags.length > 0
                                ? list.familyTags.join(', ')
                                : 'Вся сім’я'}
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
                    className="h-9 px-2.5 sm:px-3 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                      className="h-8 px-2.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs font-medium flex items-center gap-1.5 shrink-0"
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
  );
};
