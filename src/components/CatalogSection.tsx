import React, { useState } from 'react';
import {
  ThumbsUp,
  Ban,
  Plus,
  Trash2,
  Upload,
  Check,
  ShoppingCart,
  Pencil,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CatalogProduct,
  CategoryKey,
  CategoryMeta,
  CATEGORIES,
  PRESET_PHOTOS,
  compressImageFile,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';

interface CatalogSectionProps {
  listType: 'whitelist' | 'blacklist';
  catalog: CatalogProduct[];
  categories?: CategoryMeta[];
  currentUserId?: string;
  onAddCatalogProduct: (data: {
    listType: 'whitelist' | 'blacklist';
    productKeyword: string;
    brandTitle: string;
    category: CategoryKey;
    note: string;
    photoUrl: string;
    priceText: string;
  }) => Promise<void>;
  onUpdateCatalogProduct: (
    id: string,
    updates: {
      productKeyword: string;
      brandTitle: string;
      category: CategoryKey;
      note: string;
      photoUrl: string;
      priceText: string;
    }
  ) => Promise<void>;
  onDeleteCatalogProduct: (id: string) => Promise<void>;
  onQuickAddToShoppingList: (keyword: string, category: CategoryKey) => Promise<void>;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  listType,
  catalog,
  categories = CATEGORIES,
  currentUserId,
  onAddCatalogProduct,
  onUpdateCatalogProduct,
  onDeleteCatalogProduct,
  onQuickAddToShoppingList,
}) => {
  const isWhitelist = listType === 'whitelist';
  const filtered = catalog.filter((c) => c.listType === listType);

  const [showForm, setShowForm] = useState(false);
  const [productKeyword, setProductKeyword] = useState('');
  const [brandTitle, setBrandTitle] = useState('');
  const [category, setCategory] = useState<CategoryKey>('food');
  const [note, setNote] = useState('');
  const [priceText, setPriceText] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  // Edit modal state
  const [editingItem, setEditingItem] = useState<CatalogProduct | null>(null);
  const [editKeyword, setEditKeyword] = useState('');
  const [editBrandTitle, setEditBrandTitle] = useState('');
  const [editCategory, setEditCategory] = useState<CategoryKey>('food');
  const [editNote, setEditNote] = useState('');
  const [editPriceText, setEditPriceText] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editUploading, setEditUploading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    src: string;
    alt: string;
    subtitle?: string;
  } | null>(null);

  useBodyScrollLock(Boolean(editingItem));
  const editSheetRef = useSwipeToDismiss({
    enabled: Boolean(editingItem) && !zoomedPhoto,
    onClose: () => setEditingItem(null),
  });

  const openEditModal = (item: CatalogProduct) => {
    setEditingItem(item);
    setEditKeyword(item.productKeyword);
    setEditBrandTitle(item.brandTitle);
    setEditCategory(item.category || 'food');
    setEditNote(item.note || '');
    setEditPriceText(item.priceText || '');
    setEditPhotoUrl(item.photoUrl || '');
  };

  const handleEditFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditUploading(true);
    try {
      const compressed = await compressImageFile(file);
      setEditPhotoUrl(compressed);
    } finally {
      setEditUploading(false);
      e.target.value = '';
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editKeyword.trim() || !editBrandTitle.trim()) return;
    setEditSaving(true);
    try {
      await onUpdateCatalogProduct(editingItem.id, {
        productKeyword: editKeyword.trim().slice(0, 80),
        brandTitle: editBrandTitle.trim().slice(0, 120),
        category: editCategory,
        note: editNote.trim().slice(0, 500),
        photoUrl: editPhotoUrl.trim().slice(0, 25000),
        priceText: editPriceText.trim().slice(0, 60),
      });
      setEditingItem(null);
    } finally {
      setEditSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productKeyword.trim() || !brandTitle.trim()) return;
    setSaving(true);
    try {
      await onAddCatalogProduct({
        listType,
        productKeyword: productKeyword.trim().slice(0, 80),
        brandTitle: brandTitle.trim().slice(0, 120),
        category,
        note: note.trim().slice(0, 500),
        photoUrl: photoUrl.trim().slice(0, 25000),
        priceText: priceText.trim().slice(0, 60),
      });
      setProductKeyword('');
      setBrandTitle('');
      setNote('');
      setPriceText('');
      setPhotoUrl('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-full overflow-x-hidden">
      {/* Header Banner */}
      <div
        className={`rounded-3xl p-4 sm:p-6 border ${
          isWhitelist
            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
            : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isWhitelist
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {isWhitelist ? (
                <ThumbsUp className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : (
                <Ban className="w-5 h-5 sm:w-6 sm:h-6" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 break-words">
                {isWhitelist
                  ? 'Смачні та якісні продукти (Білий список)'
                  : 'Чорний список (Що купувати НЕ потрібно!)'}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1 max-w-2xl">
                {isWhitelist
                  ? 'Зберігайте улюблені марки з фото. Коли ви додасте цей продукт (наприклад, «Масло») у список покупок, ця підказка автоматично з’явиться під кнопкою «і»!'
                  : 'Додавайте продукти, які не сподобались або мають поганий склад. Чоловік чи сім’я побачать це попередження з фото прямо під кнопкою «і» в магазині!'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className={`w-full sm:w-auto h-11 px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 ${
              isWhitelist
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>
              {showForm
                ? 'Згорнути форму'
                : isWhitelist
                  ? 'Додати смачний продукт'
                  : 'Додати в чорний список'}
            </span>
          </button>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-6 space-y-4 shadow-sm"
        >
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            {isWhitelist
              ? 'Новий перевірений смачний продукт'
              : 'Новий анти-продукт у чорний список'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                Загальна назва продукту (для прив’язки до списку) *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={productKeyword}
                onChange={(e) => setProductKeyword(e.target.value)}
                placeholder="Наприклад: Масло, Сир, Хліб, Олія"
                className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
              />
              <p className="text-[11px] text-stone-500 mt-1">
                Коли в списку покупок буде «{productKeyword || 'Масло'}», під «і» підтягнеться ця картка
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                Конкретна марка / виробник *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={brandTitle}
                onChange={(e) => setBrandTitle(e.target.value)}
                placeholder={
                  isWhitelist
                    ? 'Масло Ферма Селянське 82.5% у золотій пачці'
                    : 'Спред Селянський Рослинний 60% у жовтій плівці'
                }
                className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                Група товарів
              </label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setCategory(c.key)}
                    className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      category === c.key
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                Орієнтовна ціна (необов’язково)
              </label>
              <input
                type="text"
                maxLength={60}
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder="Наприклад: 95–110 грн"
                className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
              {isWhitelist
                ? 'Чому саме цей продукт найсмачніший:'
                : 'Чому НЕ БРАТИ (попередження для чоловіка / сім’ї):'}
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isWhitelist
                  ? 'Справжній вершковий смак, ідеально для тостів та випічки...'
                  : 'Маргарин з пальмовою олією, гірчить, схожа пачка — не переплутай!'
              }
              className="w-full p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>

          {/* Photo Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Фото упаковки / продукту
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
                alt={brandTitle || 'Фото продукту'}
                className="w-full max-w-xs h-44 object-contain bg-stone-100/80 dark:bg-stone-950/60 rounded-xl border border-stone-200 dark:border-stone-700"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="h-10 px-3.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-medium flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-amber-600" />
                <span>
                  {uploading ? 'Обробка...' : 'Завантажити фото з телефону'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              {PRESET_PHOTOS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setPhotoUrl(preset.url)}
                  className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 ${
                    photoUrl === preset.url
                      ? 'border-amber-600'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                  title={preset.label}
                >
                  <ResilientImage
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="h-10 px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`h-10 px-5 rounded-xl text-white text-xs font-semibold ${
                isWhitelist
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {saving ? 'Збереження...' : 'Зберегти у список'}
            </button>
          </div>
        </form>
      )}

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const catMeta =
            categories.find((c) => c.key === item.category) ||
            categories[0] ||
            CATEGORIES[0];
          return (
            <div
              key={item.id}
              className={`bg-white dark:bg-stone-900 rounded-2xl border overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md ${
                isWhitelist
                  ? 'border-stone-200 dark:border-stone-800'
                  : 'border-rose-200 dark:border-rose-900/60'
              }`}
            >
              <div>
                {item.photoUrl.trim().length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomedPhoto({
                        src: item.photoUrl,
                        alt: item.brandTitle,
                        subtitle: `Продукт: ${item.productKeyword}`,
                      })
                    }
                    aria-label={`Збільшити фото: ${item.brandTitle}`}
                    className="relative w-full block group focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                  >
                    <ResilientImage
                      src={item.photoUrl}
                      alt={item.brandTitle}
                      className="w-full h-52 object-contain bg-stone-100/80 dark:bg-stone-950/60 transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    <span className="absolute right-2.5 bottom-2.5 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs pointer-events-none">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </button>
                ) : (
                  <ResilientImage
                    src={item.photoUrl}
                    alt={item.brandTitle}
                    className="w-full h-52 object-contain bg-stone-100/80 dark:bg-stone-950/60"
                  />
                )}

                <div className="p-5 space-y-2">
                  {/* Unboxed metadata row */}
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-stone-700 dark:text-stone-300">
                        Продукт: {item.productKeyword}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{catMeta.shortLabel}</span>
                    </div>
                    {item.priceText && (
                      <span className="font-mono font-semibold text-stone-800 dark:text-stone-200">
                        {item.priceText}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {item.brandTitle}
                  </h3>

                  {item.note && (
                    <p
                      className={`text-xs leading-relaxed ${
                        isWhitelist
                          ? 'text-stone-600 dark:text-stone-300'
                          : 'text-rose-700 dark:text-rose-300 font-medium'
                      }`}
                    >
                      {item.note}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-stone-50/70 dark:bg-stone-950/40 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                {isWhitelist ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onQuickAddToShoppingList(
                        item.productKeyword,
                        item.category
                      );
                      setAddedFeedbackId(item.id);
                      setTimeout(() => setAddedFeedbackId(null), 2000);
                    }}
                    className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    {addedFeedbackId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Додано в покупки!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Додати «{item.productKeyword}» у список</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Заборонено до покупки
                  </span>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label="Редагувати"
                    title="Редагувати"
                    className="min-w-[40px] min-h-[40px] rounded-xl text-stone-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-center transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  {(!currentUserId || !item.ownerId || item.ownerId === currentUserId) && (
                    <button
                      type="button"
                      onClick={() => onDeleteCatalogProduct(item.id)}
                      aria-label="Видалити"
                      title="Видалити"
                      className="min-w-[40px] min-h-[40px] rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Catalog Product Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
          onClick={() => setEditingItem(null)}
        >
          <div
            ref={editSheetRef}
            className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 max-h-[92vh] flex flex-col overflow-hidden shadow-2xl overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />

            <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {isWhitelist
                  ? 'Редагувати улюблений продукт'
                  : 'Редагувати запис чорного списку'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Закрити"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleEditSubmit}
              className="p-6 overflow-y-auto space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Загальна назва продукту *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editKeyword}
                  onChange={(e) => setEditKeyword(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Конкретна марка / виробник *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editBrandTitle}
                  onChange={(e) => setEditBrandTitle(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Група товарів
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setEditCategory(c.key)}
                      className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        editCategory === c.key
                          ? 'bg-amber-600 text-white'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {c.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Орієнтовна ціна
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={editPriceText}
                  onChange={(e) => setEditPriceText(e.target.value)}
                  placeholder="Наприклад: 95–110 грн"
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  {isWhitelist ? 'Чому цей продукт смачний:' : 'Чому НЕ БРАТИ:'}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Фото упаковки / продукту
                  </label>
                  {editPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setEditPhotoUrl('')}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Прибрати фото
                    </button>
                  )}
                </div>

                {editPhotoUrl && (
                  <ResilientImage
                    src={editPhotoUrl}
                    alt={editBrandTitle || 'Фото продукту'}
                    className="w-full h-48 object-contain bg-stone-100/80 dark:bg-stone-950/60 rounded-xl border border-stone-200 dark:border-stone-700"
                  />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="h-10 px-3.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-medium flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4 text-amber-600" />
                    <span>
                      {editUploading
                        ? 'Обробка...'
                        : 'Завантажити нове фото з телефону'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEditFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {PRESET_PHOTOS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setEditPhotoUrl(preset.url)}
                      className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 ${
                        editPhotoUrl === preset.url
                          ? 'border-amber-600'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      title={preset.label}
                    >
                      <ResilientImage
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="h-11 px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className={`h-11 px-5 rounded-xl text-white text-xs font-semibold ${
                    isWhitelist
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {editSaving ? 'Збереження...' : 'Зберегти зміни'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PhotoLightboxModal
        src={zoomedPhoto?.src ?? null}
        alt={zoomedPhoto?.alt ?? ''}
        subtitle={zoomedPhoto?.subtitle}
        onClose={() => setZoomedPhoto(null)}
      />
    </div>
  );
};
