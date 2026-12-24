import React, { useState } from 'react';
import {
  X,
  ThumbsUp,
  Ban,
  MessageSquare,
  Banknote,
  Camera,
  Pencil,
  CheckCircle2,
  ZoomIn,
} from 'lucide-react';
import {
  ShoppingItem,
  CatalogProduct,
  CategoryMeta,
  CATEGORIES,
  formatPriceItem,
  hasItemAdditionalInfo,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';

interface ItemInfoModalProps {
  item: ShoppingItem | null;
  listTitle?: string;
  catalog: CatalogProduct[];
  categories?: CategoryMeta[];
  onClose: () => void;
  onEditItem: (item: ShoppingItem) => void;
}

export const ItemInfoModal: React.FC<ItemInfoModalProps> = ({
  item,
  listTitle,
  catalog,
  categories = CATEGORIES,
  onClose,
  onEditItem,
}) => {
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    src: string;
    alt: string;
    subtitle?: string;
  } | null>(null);

  useBodyScrollLock(Boolean(item));
  const sheetRef = useSwipeToDismiss({
    enabled: Boolean(item) && !zoomedPhoto,
    onClose,
  });

  if (!item) return null;

  const { whitelistMatches, blacklistMatches } = hasItemAdditionalInfo(
    item,
    catalog
  );
  const priceLabel = formatPriceItem(
    item.priceMode,
    item.priceExact,
    item.priceMin,
    item.priceMax
  );
  const categoryMeta =
    categories.find((c) => c.key === item.category) ||
    categories[0] ||
    CATEGORIES[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle for mobile bottom sheet */}
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-stone-200 dark:border-stone-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 mb-1">
              <span>{categoryMeta.label}</span>
              {listTitle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{listTitle}</span>
                </>
              )}
              {item.quantity && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-stone-700 dark:text-stone-200">
                    {item.quantity}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
              {item.name}
            </h2>
          </div>

          <button
            onClick={onClose}
            aria-label="Закрити"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Estimated Price */}
          {priceLabel && (
            <div className="flex items-center justify-between p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-600/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {item.priceMode === 'range'
                      ? 'Орієнтовний діапазон ціни (від – до)'
                      : 'Орієнтовна конкретна ціна'}
                  </p>
                  <p className="text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100">
                    {priceLabel}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Comment / Instruction */}
          {item.comment.trim().length > 0 && (
            <div className="p-4 rounded-2xl bg-stone-100/80 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                <MessageSquare className="w-4 h-4 text-amber-600" />
                <span>Коментар до покупки</span>
              </div>
              <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                {item.comment}
              </p>
            </div>
          )}

          {/* Attached Item Photo */}
          {item.photoUrl.trim().length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-stone-300">
                <Camera className="w-4 h-4 text-amber-600" />
                <span>Прикріплене фото товару</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setZoomedPhoto({
                    src: item.photoUrl,
                    alt: item.name,
                  })
                }
                aria-label={`Збільшити фото: ${item.name}`}
                className="relative w-full block rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 group"
              >
                <ResilientImage
                  src={item.photoUrl}
                  alt={item.name}
                  className="w-full h-56 object-contain bg-stone-100/80 dark:bg-stone-950/60"
                />
                <span className="absolute right-2.5 bottom-2.5 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs pointer-events-none">
                  <ZoomIn className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}

          {/* BLACKLIST WARNING: Products NOT to buy */}
          {blacklistMatches.length > 0 && (
            <div className="rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/80 p-4 space-y-3">
              <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-300">
                <Ban className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold">
                    Увага! Чорний список — ЦЕ НЕ КУПУВАТИ
                  </h3>
                  <p className="text-xs text-rose-600/90 dark:text-rose-300/80">
                    Підказка для сім’ї: уникайте цих марок у магазині
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {blacklistMatches.map((bad) => (
                  <div
                    key={bad.id}
                    className="bg-white dark:bg-stone-900 rounded-xl p-3 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row gap-3"
                  >
                    {bad.photoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedPhoto({
                            src: bad.photoUrl,
                            alt: bad.brandTitle,
                            subtitle: `Не брати · ${bad.productKeyword}`,
                          })
                        }
                        aria-label={`Збільшити фото: ${bad.brandTitle}`}
                        className="relative w-full sm:w-28 h-32 sm:h-24 rounded-lg overflow-hidden shrink-0 group"
                      >
                        <ResilientImage
                          src={bad.photoUrl}
                          alt={bad.brandTitle}
                          className="w-full h-full object-contain bg-stone-100/80 dark:bg-stone-950/60"
                        />
                        <span className="absolute right-1.5 bottom-1.5 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs pointer-events-none">
                          <ZoomIn className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                          {bad.brandTitle}
                        </p>
                        {bad.priceText && (
                          <span className="text-xs font-mono text-stone-500 shrink-0">
                            {bad.priceText}
                          </span>
                        )}
                      </div>
                      {bad.note && (
                        <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 leading-relaxed">
                          Чому не брати: {bad.note}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WHITELIST RECOMMENDATION: Tasty / Quality products to buy */}
          {whitelistMatches.length > 0 && (
            <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800/70 p-4 space-y-3">
              <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
                <ThumbsUp className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold">
                    Перевірено: Якісні та смачні марки (Що брати)
                  </h3>
                  <p className="text-xs text-emerald-700/90 dark:text-emerald-300/80">
                    З нашого сімейного списку улюблених продуктів
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {whitelistMatches.map((good) => (
                  <div
                    key={good.id}
                    className="bg-white dark:bg-stone-900 rounded-xl p-3 border border-emerald-200 dark:border-emerald-900/60 flex flex-col sm:flex-row gap-3"
                  >
                    {good.photoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedPhoto({
                            src: good.photoUrl,
                            alt: good.brandTitle,
                            subtitle: `Смачне · ${good.productKeyword}`,
                          })
                        }
                        aria-label={`Збільшити фото: ${good.brandTitle}`}
                        className="relative w-full sm:w-28 h-32 sm:h-24 rounded-lg overflow-hidden shrink-0 group"
                      >
                        <ResilientImage
                          src={good.photoUrl}
                          alt={good.brandTitle}
                          className="w-full h-full object-contain bg-stone-100/80 dark:bg-stone-950/60"
                        />
                        <span className="absolute right-1.5 bottom-1.5 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs pointer-events-none">
                          <ZoomIn className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{good.brandTitle}</span>
                        </p>
                        {good.priceText && (
                          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                            {good.priceText}
                          </span>
                        )}
                      </div>
                      {good.note && (
                        <p className="text-xs text-stone-600 dark:text-stone-300 mt-1 leading-relaxed">
                          {good.note}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-stone-50 dark:bg-stone-950/60 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              onClose();
              onEditItem(item);
            }}
            className="h-11 px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Pencil className="w-4 h-4" />
            <span>Редагувати деталі</span>
          </button>

          <button
            onClick={onClose}
            className="h-11 px-6 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Зрозуміло
          </button>
        </div>
      </div>

      <PhotoLightboxModal
        src={zoomedPhoto?.src ?? null}
        alt={zoomedPhoto?.alt ?? ''}
        subtitle={zoomedPhoto?.subtitle}
        onClose={() => setZoomedPhoto(null)}
      />
    </div>
  );
};
