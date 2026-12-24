import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  CheckSquare,
  Square,
  Send,
  ListChecks,
} from 'lucide-react';
import {
  ShoppingItem,
  CatalogProduct,
  CategoryMeta,
  CATEGORIES,
  formatPriceItem,
  findMatchingCatalogProducts,
} from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import { Capacitor } from '@capacitor/core';
import { WidgetBridge } from '../nativeBridge';

interface ShareModalProps {
  isOpen: boolean;
  listTitle: string;
  items: ShoppingItem[];
  catalog: CatalogProduct[];
  categories?: CategoryMeta[];
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  listTitle,
  items,
  catalog,
  categories = CATEGORIES,
  onClose,
}) => {
  const [mode, setMode] = useState<'all' | 'select'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [includeHints, setIncludeHints] = useState(true);
  const [copied, setCopied] = useState(false);

  useBodyScrollLock(isOpen);
  const sheetRef = useSwipeToDismiss({
    enabled: isOpen,
    onClose,
  });

  useEffect(() => {
    if (isOpen) {
      // Pre-select all unbought items by default for the checkbox mode
      const unbought = items.filter((i) => !i.completed).map((i) => i.id);
      setSelectedIds(
        new Set(unbought.length > 0 ? unbought : items.map((i) => i.id))
      );
      setCopied(false);
    }
  }, [isOpen, items]);

  const itemsToShare = useMemo(() => {
    if (mode === 'all') return items;
    return items.filter((i) => selectedIds.has(i.id));
  }, [mode, items, selectedIds]);

  const trimmedTitle = listTitle.trim();
  const hideListTitle =
    !trimmedTitle || trimmedTitle.toLowerCase() === 'основний';

  const formattedText = useMemo(() => {
    if (itemsToShare.length === 0) {
      return hideListTitle
        ? 'Список покупок порожній.'
        : `Список покупок «${trimmedTitle}» порожній.`;
    }

    const headerLine = hideListTitle
      ? '🛒 КупиХліба:'
      : `🛒 КупиХліба — ${trimmedTitle}:`;
    const lines: string[] = [headerLine];

    const appendCategorySection = (label: string, catItems: ShoppingItem[]) => {
      if (catItems.length === 0) return;
      lines.push(`\n▪ ${label.toUpperCase()}:`);
      for (const item of catItems) {
        const statusMark = item.completed ? '✓' : '☐';
        const qtyPart = item.quantity ? ` (${item.quantity})` : '';
        const priceStr = formatPriceItem(
          item.priceMode,
          item.priceExact,
          item.priceMin,
          item.priceMax
        );
        const pricePart = priceStr ? ` — ~${priceStr}` : '';
        lines.push(`${statusMark} ${item.name}${qtyPart}${pricePart}`);

        if (includeHints) {
          if (item.comment.trim()) {
            lines.push(`   ↳ Примітка: ${item.comment.trim()}`);
          }
          const { whitelist, blacklist } = findMatchingCatalogProducts(
            item.name,
            catalog
          );
          for (const good of whitelist) {
            lines.push(
              `   ↳ Що брати: ${good.brandTitle}${good.note ? ` (${good.note})` : ''}`
            );
          }
          for (const bad of blacklist) {
            lines.push(
              `   ↳ НЕ БРАТИ: ${bad.brandTitle}${bad.note ? ` (${bad.note})` : ''}`
            );
          }
        }
      }
    };

    const renderedItemIds = new Set<string>();
    for (const cat of categories) {
      const catItems = itemsToShare.filter((i) => i.category === cat.key);
      if (catItems.length === 0) continue;
      for (const it of catItems) renderedItemIds.add(it.id);
      appendCategorySection(cat.shortLabel || cat.label, catItems);
    }

    const uncategorizedItems = itemsToShare.filter(
      (i) => !renderedItemIds.has(i.id)
    );
    if (uncategorizedItems.length > 0) {
      appendCategorySection('Інше', uncategorizedItems);
    }

    return lines.join('\n');
  }, [itemsToShare, trimmedTitle, hideListTitle, includeHints, catalog, categories]);

  if (!isOpen) return null;

  const toggleItemSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy
    }
  };

  const handleNativeShare = async () => {
    const shareTitle = hideListTitle ? 'КупиХліба' : `КупиХліба: ${trimmedTitle}`;
    if (Capacitor.isNativePlatform()) {
      try {
        await WidgetBridge.shareText({
          title: shareTitle,
          text: formattedText,
        });
        return;
      } catch {
        // Fall through to Web Share / clipboard fallback if native share fails
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: formattedText,
        });
      } catch {
        // User cancelled
      }
    } else {
      await handleCopy();
    }
  };

  const encodedText = encodeURIComponent(formattedText);
  const telegramUrl = `tg://msg?text=${encodedText}`;
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
  const viberUrl = `viber://forward?text=${encodedText}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 max-h-[92vh] flex flex-col overflow-hidden shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800">
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Поділитись списком у месенджері
            </h2>
            {!hideListTitle && (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {trimmedTitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Закрити"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector: Send Entire List vs Pick with Checkboxes */}
        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 dark:bg-stone-800 rounded-2xl">
            <button
              type="button"
              onClick={() => setMode('all')}
              className={`h-11 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'all'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-700 dark:text-stone-300 hover:text-stone-900'
              }`}
            >
              <Send className="w-4 h-4" />
              <span>Відправити весь список</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('select')}
              className={`h-11 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'select'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-700 dark:text-stone-300 hover:text-stone-900'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Обрати галочками</span>
            </button>
          </div>

          {/* Checkbox picker when mode === 'select' */}
          {mode === 'select' && (
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden">
              <div className="px-4 py-2.5 bg-stone-50 dark:bg-stone-800/60 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-700 dark:text-stone-300">
                  Обрано: {selectedIds.size} з {items.length}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        new Set(
                          items.filter((i) => !i.completed).map((i) => i.id)
                        )
                      )
                    }
                    className="text-amber-700 dark:text-amber-400 font-medium hover:underline"
                  >
                    Тільки некуплені
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.size === items.length
                          ? new Set()
                          : new Set(items.map((i) => i.id))
                      )
                    }
                    className="text-stone-600 dark:text-stone-400 font-medium hover:underline"
                  >
                    {selectedIds.size === items.length
                      ? 'Зняти всі'
                      : 'Обрати всі'}
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800">
                {items.map((item) => {
                  const checked = selectedIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItemSelection(item.id)}
                      className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {checked ? (
                          <CheckSquare className="w-5 h-5 text-amber-600 shrink-0" />
                        ) : (
                          <Square className="w-5 h-5 text-stone-400 shrink-0" />
                        )}
                        <span
                          className={`text-sm truncate ${
                            checked
                              ? 'font-medium text-stone-900 dark:text-stone-100'
                              : 'text-stone-500'
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>
                      {item.quantity && (
                        <span className="text-xs font-mono text-stone-500 ml-2 shrink-0">
                          {item.quantity}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Include White/Black list hints toggle */}
          <button
            type="button"
            onClick={() => setIncludeHints((prev) => !prev)}
            className="w-full p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 flex items-center justify-between text-left"
          >
            <div>
              <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                Додати підказки з Білого та Чорного списків
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Щоб у повідомленні одразу було видно, яку марку брати, а яку ні
              </p>
            </div>
            {includeHints ? (
              <CheckSquare className="w-5 h-5 text-amber-600 shrink-0" />
            ) : (
              <Square className="w-5 h-5 text-stone-400 shrink-0" />
            )}
          </button>

          {/* Message Preview */}
          <div>
            <p className="text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">
              Попередній перегляд повідомлення:
            </p>
            <pre className="p-3.5 rounded-2xl bg-stone-100 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 text-xs font-mono text-stone-800 dark:text-stone-200 whitespace-pre-wrap max-h-44 overflow-y-auto leading-relaxed">
              {formattedText}
            </pre>
          </div>

          {/* Messenger Targets */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <a
                href={telegramUrl}
                className="h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Telegram</span>
              </a>
              <a
                href={viberUrl}
                className="h-11 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Viber</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="h-11 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-600">Скопійовано!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Копіювати текст</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                className="h-11 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Share2 className="w-4 h-4" />
                <span>Інший месенджер</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
