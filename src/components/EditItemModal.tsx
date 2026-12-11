import React, { useState, useEffect } from 'react';
import { X, Upload, Trash2, Check } from 'lucide-react';
import {
  ShoppingItem,
  CategoryKey,
  CategoryMeta,
  PriceMode,
  CATEGORIES,
  PRESET_PHOTOS,
  compressImageFile,
  getCategoryDotClass,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { RoundedSelectField } from './RoundedSelectField';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface EditItemModalProps {
  item: ShoppingItem | null;
  categories?: CategoryMeta[];
  onClose: () => void;
  onSave: (
    itemId: string,
    updates: {
      name: string;
      quantity: string;
      category: CategoryKey;
      comment: string;
      photoUrl: string;
      priceMode: PriceMode;
      priceExact: number;
      priceMin: number;
      priceMax: number;
    }
  ) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
}

export const EditItemModal: React.FC<EditItemModalProps> = ({
  item,
  categories = CATEGORIES,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [category, setCategory] = useState<CategoryKey>('food');
  const [comment, setComment] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [priceMode, setPriceMode] = useState<PriceMode>('none');
  const [priceExact, setPriceExact] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useBodyScrollLock(Boolean(item));

  useEffect(() => {
    if (item) {
      setName(item.name);
      setQuantity(item.quantity);
      setCategory(item.category);
      setComment(item.comment);
      setPhotoUrl(item.photoUrl);
      setPriceMode(item.priceMode);
      setPriceExact(item.priceExact > 0 ? String(item.priceExact) : '');
      setPriceMin(item.priceMin > 0 ? String(item.priceMin) : '');
      setPriceMax(item.priceMax > 0 ? String(item.priceMax) : '');
    }
  }, [item]);

  if (!item) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      console.error(err);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(item.id, {
        name: name.trim().slice(0, 120),
        quantity: quantity.trim().slice(0, 40),
        category,
        comment: comment.trim().slice(0, 500),
        photoUrl: photoUrl.trim().slice(0, 25000),
        priceMode,
        priceExact:
          priceMode === 'exact' ? Math.max(0, Number(priceExact) || 0) : 0,
        priceMin:
          priceMode === 'range' ? Math.max(0, Number(priceMin) || 0) : 0,
        priceMax:
          priceMode === 'range' ? Math.max(0, Number(priceMax) || 0) : 0,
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
        className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 max-h-[92vh] flex flex-col overflow-hidden shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            Деталі товару (для кнопки «і»)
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
          {/* Name & Quantity side by side */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-7 sm:col-span-8">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                Назва продукту *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Наприклад: Масло вершкове"
                className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="col-span-5 sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                Кількість
              </label>
              <input
                type="text"
                maxLength={40}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="2 пачки..."
                className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Group / Category Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
              Категорія
            </label>
            <RoundedSelectField
              value={category}
              onChange={(val) => setCategory(val)}
              modalTitle="Категорія товару"
              options={categories.map((c) => ({
                value: c.key,
                label: c.label,
                dotClass: getCategoryDotClass(c),
              }))}
              triggerClassName="w-full h-11 px-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Estimated Price: None / Exact / Range (Від-До) */}
          <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 space-y-3">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Орієнтовна ціна продукту (грн)
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-900 rounded-xl">
              <button
                type="button"
                onClick={() => setPriceMode('none')}
                className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  priceMode === 'none'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Без ціни
              </button>
              <button
                type="button"
                onClick={() => setPriceMode('exact')}
                className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  priceMode === 'exact'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Конкретна ціна
              </button>
              <button
                type="button"
                onClick={() => setPriceMode('range')}
                className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  priceMode === 'range'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Діапазон Від–До
              </button>
            </div>

            {priceMode === 'exact' && (
              <div>
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step="1"
                  value={priceExact}
                  onChange={(e) => setPriceExact(e.target.value)}
                  placeholder="Наприклад: 95"
                  className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono text-stone-900 dark:text-stone-100"
                />
              </div>
            )}

            {priceMode === 'range' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] text-stone-500 mb-1">
                    Від (грн)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="1000000"
                    step="1"
                    value={priceMin}
                    onChange={(e) => setPriceMin(e.target.value)}
                    placeholder="85"
                    className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <span className="block text-[11px] text-stone-500 mb-1">
                    До (грн)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="1000000"
                    step="1"
                    value={priceMax}
                    onChange={(e) => setPriceMax(e.target.value)}
                    placeholder="115"
                    className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Comment */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
              Коментар / уточнення для сім’ї
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Наприклад: Візьми свіже за сьогоднішньою датою, на середній полиці..."
              className="w-full p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Photo Attachment */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Фото товару (з’явиться під кнопкою «і»)
              </label>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Прибрати фото
                </button>
              )}
            </div>

            {photoUrl && (
              <ResilientImage
                src={photoUrl}
                alt={name || 'Фото товару'}
                className="w-full h-44 object-contain bg-stone-100/80 dark:bg-stone-950/60 rounded-xl border border-stone-200 dark:border-stone-700"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="h-10 px-3.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-amber-600" />
                <span>
                  {uploadingPhoto
                    ? 'Стиснення фото...'
                    : 'Завантажити з телефону'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mb-2">
                Або оберіть швидке фото зі зразків:
              </p>
              <div className="grid grid-cols-5 gap-2">
                {PRESET_PHOTOS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setPhotoUrl(preset.url)}
                    className={`relative rounded-lg overflow-hidden border-2 transition-all h-14 ${
                      photoUrl === preset.url
                        ? 'border-amber-600 ring-2 ring-amber-500/40'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    title={preset.label}
                  >
                    <ResilientImage
                      src={preset.url}
                      alt={preset.label}
                      className="w-full h-full object-cover"
                    />
                    {photoUrl === preset.url && (
                      <div className="absolute inset-0 bg-amber-600/30 flex items-center justify-center">
                        <Check className="w-4 h-4 text-white drop-shadow" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-200 dark:border-stone-800">
            <button
              type="button"
              onClick={async () => {
                await onDelete(item.id);
                onClose();
              }}
              className="h-11 px-3.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>Видалити</span>
            </button>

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
                {saving ? 'Збереження...' : 'Зберегти'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
