export type ListColorKey = 'amber' | 'emerald' | 'rose' | 'sky' | 'violet' | 'slate';

export type CategoryKey = string;

export type PriceMode = 'none' | 'exact' | 'range';

export interface ShoppingList {
  id: string;
  title: string;
  color: ListColorKey;
  ownerId: string;
  ownerName: string;
  isSharedWithFamily: boolean;
  familyTags: string[];
  memberIds: string[];
}

export interface FamilyContact {
  id: string;
  ownerId: string;
  contactUid: string;
  name: string;
}

export interface ShoppingItem {
  id: string;
  listId: string;
  ownerId: string;
  memberIds: string[];
  name: string;
  quantity: string;
  category: CategoryKey;
  completed: boolean;
  comment: string;
  photoUrl: string;
  priceMode: PriceMode;
  priceExact: number;
  priceMin: number;
  priceMax: number;
  updatedAt?: number;
}

export interface CatalogProduct {
  id: string;
  ownerId: string;
  memberIds: string[];
  listType: 'whitelist' | 'blacklist';
  productKeyword: string;
  brandTitle: string;
  category: CategoryKey;
  note: string;
  photoUrl: string;
  priceText: string;
}

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  shortLabel: string;
  headerBgClass: string;
  headerTextClass: string;
  keywords: string[];
}

export const CATEGORIES: CategoryMeta[] = [
  {
    key: 'food',
    label: 'Продукти',
    shortLabel: 'Продукти',
    headerBgClass:
      'bg-amber-100/90 dark:bg-amber-950/60 border-amber-200/90 dark:border-amber-800/70',
    headerTextClass: 'text-amber-900 dark:text-amber-200',
    keywords: [
      'хліб', 'батон', 'булка', 'масло', 'молоко', 'кефір', 'сметана', 'вершки',
      'сир', 'яйця', 'курка', 'м\'ясо', 'ковбаса', 'сосиски', 'риба', 'олія',
      'крупа', 'гречка', 'рис', 'макарони', 'борошно', 'цукор', 'сіль', 'кава',
      'чай', 'шоколад', 'печиво', 'яблука', 'банани', 'помідори', 'огірки',
      'картопля', 'цибуля', 'морква', 'вода', 'сік', 'йогурт', 'лаваш',
    ],
  },
  {
    key: 'chemistry',
    label: 'Хімія',
    shortLabel: 'Хімія',
    headerBgClass:
      'bg-sky-100/90 dark:bg-sky-950/60 border-sky-200/90 dark:border-sky-800/70',
    headerTextClass: 'text-sky-900 dark:text-sky-200',
    keywords: [
      'порошок', 'мило', 'шампунь', 'гель', 'зубна', 'паста', 'папір',
      'серветки', 'губки', 'засіб', 'рідина', 'відбілювач', 'кондиціонер',
      'дезодорант', 'крем', 'прання', 'посуд', 'сміття', 'пакети',
    ],
  },
  {
    key: 'clothes',
    label: 'Одяг',
    shortLabel: 'Одяг',
    headerBgClass:
      'bg-rose-100/90 dark:bg-rose-950/60 border-rose-200/90 dark:border-rose-800/70',
    headerTextClass: 'text-rose-900 dark:text-rose-200',
    keywords: [
      'шкарпетки', 'футболка', 'штани', 'джинси', 'куртка', 'светр',
      'білизна', 'колготки', 'взуття', 'кросівки', 'тапочки', 'шапка',
    ],
  },
  {
    key: 'home',
    label: 'Дім',
    shortLabel: 'Дім',
    headerBgClass:
      'bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-200/90 dark:border-emerald-800/70',
    headerTextClass: 'text-emerald-900 dark:text-emerald-200',
    keywords: [
      'лампочка', 'батарейки', 'фольга', 'пергамент', 'рушник', 'постіль',
      'контейнер', 'свічки', 'сірники', 'клей', 'скотч',
    ],
  },
  {
    key: 'pharmacy',
    label: 'Аптека',
    shortLabel: 'Аптека',
    headerBgClass:
      'bg-teal-100/90 dark:bg-teal-950/60 border-teal-200/90 dark:border-teal-800/70',
    headerTextClass: 'text-teal-900 dark:text-teal-200',
    keywords: [
      'вітаміни', 'пластир', 'бинт', 'таблетки', 'сироп', 'краплі',
      'термометр', 'антисептик', 'мазь',
    ],
  },
  {
    key: 'kids',
    label: 'Діти',
    shortLabel: 'Діти',
    headerBgClass:
      'bg-violet-100/90 dark:bg-violet-950/60 border-violet-200/90 dark:border-violet-800/70',
    headerTextClass: 'text-violet-900 dark:text-violet-200',
    keywords: [
      'підгузки', 'памперси', 'пюре', 'іграшка', 'вологі серветки',
      'дитяче', 'суміш', 'соска', 'пляшечка',
    ],
  },
  {
    key: 'pets',
    label: 'Тварини',
    shortLabel: 'Тварини',
    headerBgClass:
      'bg-orange-100/90 dark:bg-orange-950/60 border-orange-200/90 dark:border-orange-800/70',
    headerTextClass: 'text-orange-900 dark:text-orange-200',
    keywords: [
      'корм', 'наповнювач', 'смаколики для кота', 'корм для собаки',
      'нашийник', 'лоток', 'котячий', 'собачий',
    ],
  },
  {
    key: 'other',
    label: 'Інше',
    shortLabel: 'Інше',
    headerBgClass:
      'bg-indigo-100/90 dark:bg-indigo-950/60 border-indigo-200/90 dark:border-indigo-800/70',
    headerTextClass: 'text-indigo-900 dark:text-indigo-200',
    keywords: [],
  },
];

export const CATEGORY_COLOR_PRESETS = [
  {
    name: 'Бурштиновий',
    dotClass: 'bg-amber-500',
    headerBgClass:
      'bg-amber-100/90 dark:bg-amber-950/60 border-amber-200/90 dark:border-amber-800/70',
    headerTextClass: 'text-amber-900 dark:text-amber-200',
  },
  {
    name: 'Блакитний',
    dotClass: 'bg-sky-500',
    headerBgClass:
      'bg-sky-100/90 dark:bg-sky-950/60 border-sky-200/90 dark:border-sky-800/70',
    headerTextClass: 'text-sky-900 dark:text-sky-200',
  },
  {
    name: 'Кораловий',
    dotClass: 'bg-rose-500',
    headerBgClass:
      'bg-rose-100/90 dark:bg-rose-950/60 border-rose-200/90 dark:border-rose-800/70',
    headerTextClass: 'text-rose-900 dark:text-rose-200',
  },
  {
    name: 'Смарагдовий',
    dotClass: 'bg-emerald-500',
    headerBgClass:
      'bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-200/90 dark:border-emerald-800/70',
    headerTextClass: 'text-emerald-900 dark:text-emerald-200',
  },
  {
    name: 'Бірюзовий',
    dotClass: 'bg-teal-500',
    headerBgClass:
      'bg-teal-100/90 dark:bg-teal-950/60 border-teal-200/90 dark:border-teal-800/70',
    headerTextClass: 'text-teal-900 dark:text-teal-200',
  },
  {
    name: 'Лавандовий',
    dotClass: 'bg-violet-500',
    headerBgClass:
      'bg-violet-100/90 dark:bg-violet-950/60 border-violet-200/90 dark:border-violet-800/70',
    headerTextClass: 'text-violet-900 dark:text-violet-200',
  },
  {
    name: 'Помаранчевий',
    dotClass: 'bg-orange-500',
    headerBgClass:
      'bg-orange-100/90 dark:bg-orange-950/60 border-orange-200/90 dark:border-orange-800/70',
    headerTextClass: 'text-orange-900 dark:text-orange-200',
  },
  {
    name: 'Індиго',
    dotClass: 'bg-indigo-500',
    headerBgClass:
      'bg-indigo-100/90 dark:bg-indigo-950/60 border-indigo-200/90 dark:border-indigo-800/70',
    headerTextClass: 'text-indigo-900 dark:text-indigo-200',
  },
];

const CATEGORIES_STORAGE_KEY = 'kupykhliba_categories_v2';

export function loadStoredCategories(): CategoryMeta[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    // Preserve custom user categories from v1 if present
    const rawV1 = localStorage.getItem('kupykhliba_categories_v1');
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      if (Array.isArray(parsedV1)) {
        const customCats = parsedV1.filter(
          (c: CategoryMeta) => c && typeof c.key === 'string' && c.key.startsWith('cat_')
        );
        if (customCats.length > 0) {
          return [...CATEGORIES, ...customCats];
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return CATEGORIES;
}

export function saveStoredCategories(categories: CategoryMeta[]): void {
  try {
    localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
  } catch {
    // ignore storage errors
  }
}

export function getCategoryDotClass(cat?: CategoryMeta): string {
  const bg = cat?.headerBgClass || '';
  if (bg.includes('sky')) return 'bg-sky-500';
  if (bg.includes('rose')) return 'bg-rose-500';
  if (bg.includes('emerald')) return 'bg-emerald-500';
  if (bg.includes('teal')) return 'bg-teal-500';
  if (bg.includes('violet')) return 'bg-violet-500';
  if (bg.includes('orange')) return 'bg-orange-500';
  if (bg.includes('indigo')) return 'bg-indigo-500';
  return 'bg-amber-500';
}

export function getCategoryHexColor(cat?: CategoryMeta): string {
  const bg = cat?.headerBgClass || '';
  if (bg.includes('sky')) return '#0EA5E9';
  if (bg.includes('rose')) return '#F43F5E';
  if (bg.includes('emerald')) return '#10B981';
  if (bg.includes('teal')) return '#14B8A6';
  if (bg.includes('violet')) return '#8B5CF6';
  if (bg.includes('orange')) return '#F97316';
  if (bg.includes('indigo')) return '#6366F1';
  return '#F59E0B';
}

export interface WidgetSettings {
  opacity: number; // 0 to 100 (0 = fully transparent, 100 = solid background)
  fontSizeSp: number; // 11 to 24
  theme: 'light' | 'dark';
  pinnedListId: string; // 'ACTIVE' (follow currently opened list) or specific list id or 'ALL'
  showCompleted: boolean;
}

const WIDGET_SETTINGS_STORAGE_KEY = 'kupykhliba_widget_settings_v1';

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  opacity: 85,
  fontSizeSp: 15,
  theme: 'light',
  pinnedListId: 'ACTIVE',
  showCompleted: true,
};

export function loadWidgetSettings(): WidgetSettings {
  try {
    const raw = localStorage.getItem(WIDGET_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_WIDGET_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WidgetSettings>;
    const opacity =
      typeof parsed.opacity === 'number'
        ? Math.min(100, Math.max(0, Math.round(parsed.opacity)))
        : DEFAULT_WIDGET_SETTINGS.opacity;
    const fontSizeSp =
      typeof parsed.fontSizeSp === 'number'
        ? Math.min(24, Math.max(11, Math.round(parsed.fontSizeSp)))
        : DEFAULT_WIDGET_SETTINGS.fontSizeSp;
    const theme = parsed.theme === 'dark' ? 'dark' : 'light';
    const pinnedListId =
      typeof parsed.pinnedListId === 'string' && parsed.pinnedListId
        ? parsed.pinnedListId
        : 'ACTIVE';
    const showCompleted = parsed.showCompleted !== false;
    return { opacity, fontSizeSp, theme, pinnedListId, showCompleted };
  } catch {
    return DEFAULT_WIDGET_SETTINGS;
  }
}

export function saveWidgetSettings(settings: WidgetSettings): void {
  try {
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export type FabPosition = 'left' | 'center' | 'right';

const FAB_POSITION_STORAGE_KEY = 'kupykhliba_fab_position_v1';

export function loadFabPosition(): FabPosition {
  try {
    const raw = localStorage.getItem(FAB_POSITION_STORAGE_KEY);
    if (raw === 'left' || raw === 'center' || raw === 'right') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'right';
}

export function saveFabPosition(position: FabPosition): void {
  try {
    localStorage.setItem(FAB_POSITION_STORAGE_KEY, position);
  } catch {
    // ignore storage errors
  }
}

export interface ListColorTheme {
  key: ListColorKey;
  label: string;
  dotClass: string;
  activeBgClass: string;
  activeTextClass: string;
  borderClass: string;
  softBgClass: string;
  headerAccentClass: string;
}

export const LIST_COLORS: Record<ListColorKey, ListColorTheme> = {
  amber: {
    key: 'amber',
    label: 'Теплий хлібний',
    dotClass: 'bg-amber-600',
    activeBgClass: 'bg-amber-600 text-white',
    activeTextClass: 'text-amber-800 dark:text-amber-300',
    borderClass: 'border-amber-300 dark:border-amber-700/60',
    softBgClass: 'bg-amber-50/80 dark:bg-amber-950/30',
    headerAccentClass: 'text-amber-700 dark:text-amber-400',
  },
  emerald: {
    key: 'emerald',
    label: 'Свіжа зелень',
    dotClass: 'bg-emerald-600',
    activeBgClass: 'bg-emerald-600 text-white',
    activeTextClass: 'text-emerald-800 dark:text-emerald-300',
    borderClass: 'border-emerald-300 dark:border-emerald-700/60',
    softBgClass: 'bg-emerald-50/80 dark:bg-emerald-950/30',
    headerAccentClass: 'text-emerald-700 dark:text-emerald-400',
  },
  rose: {
    key: 'rose',
    label: 'Ягідний корал',
    dotClass: 'bg-rose-600',
    activeBgClass: 'bg-rose-600 text-white',
    activeTextClass: 'text-rose-800 dark:text-rose-300',
    borderClass: 'border-rose-300 dark:border-rose-700/60',
    softBgClass: 'bg-rose-50/80 dark:bg-rose-950/30',
    headerAccentClass: 'text-rose-700 dark:text-rose-400',
  },
  sky: {
    key: 'sky',
    label: 'Чисте небо',
    dotClass: 'bg-sky-600',
    activeBgClass: 'bg-sky-600 text-white',
    activeTextClass: 'text-sky-800 dark:text-sky-300',
    borderClass: 'border-sky-300 dark:border-sky-700/60',
    softBgClass: 'bg-sky-50/80 dark:bg-sky-950/30',
    headerAccentClass: 'text-sky-700 dark:text-sky-400',
  },
  violet: {
    key: 'violet',
    label: 'Лавандовий',
    dotClass: 'bg-violet-600',
    activeBgClass: 'bg-violet-600 text-white',
    activeTextClass: 'text-violet-800 dark:text-violet-300',
    borderClass: 'border-violet-300 dark:border-violet-700/60',
    softBgClass: 'bg-violet-50/80 dark:bg-violet-950/30',
    headerAccentClass: 'text-violet-700 dark:text-violet-400',
  },
  slate: {
    key: 'slate',
    label: 'Графітовий',
    dotClass: 'bg-stone-700',
    activeBgClass: 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900',
    activeTextClass: 'text-stone-800 dark:text-stone-200',
    borderClass: 'border-stone-300 dark:border-stone-700',
    softBgClass: 'bg-stone-100/80 dark:bg-stone-900/60',
    headerAccentClass: 'text-stone-700 dark:text-stone-300',
  },
};

export const PRESET_PHOTOS = [
  {
    label: 'Масло вершкове 82.5% (Еталон)',
    url: '/src/assets/images/butter_good_ferma_1796626312718.jpg',
  },
  {
    label: 'Спред рослинний (Не брати!)',
    url: '/src/assets/images/butter_bad_spread_1796626307492.jpg',
  },
  {
    label: 'Хліб на заквасці',
    url: '/src/assets/images/bread_sourdough_loaf_1796626314779.jpg',
  },
  {
    label: 'Сир Гауда витриманий',
    url: '/src/assets/images/cheese_aged_gouda_1796626313098.jpg',
  },
  {
    label: 'Оливкова олія Extra Virgin',
    url: '/src/assets/images/olive_oil_bottle_1796626315751.jpg',
  },
];

export const FAMILY_ROLE_PRESETS = [
  'Чоловік',
  'Дружина',
  'Діти',
  'Батьки',
  'Вся сім\'я',
];

export function detectCategoryFromName(name: string): CategoryKey {
  const lower = name.toLowerCase().trim();
  for (const cat of CATEGORIES) {
    if (cat.keywords.some((kw) => lower.includes(kw))) {
      return cat.key;
    }
  }
  return 'food';
}

export function formatPriceItem(
  priceMode: PriceMode,
  priceExact: number,
  priceMin: number,
  priceMax: number
): string | null {
  if (priceMode === 'exact' && priceExact > 0) {
    return `${priceExact} грн`;
  }
  if (priceMode === 'range' && (priceMin > 0 || priceMax > 0)) {
    if (priceMin > 0 && priceMax > 0) {
      return `${priceMin}–${priceMax} грн`;
    }
    if (priceMin > 0) return `від ${priceMin} грн`;
    if (priceMax > 0) return `до ${priceMax} грн`;
  }
  return null;
}

/**
 * Matches a shopping item name (e.g., "Масло", "Купити масло 2 пачки")
 * against products in the White List (tasty favorites) and Black List (forbidden products).
 */
export function findMatchingCatalogProducts(
  itemName: string,
  catalog: CatalogProduct[]
): { whitelist: CatalogProduct[]; blacklist: CatalogProduct[] } {
  const normalizedItem = itemName.toLowerCase().trim();
  if (!normalizedItem) return { whitelist: [], blacklist: [] };

  const itemWords = normalizedItem
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const matches = catalog.filter((entry) => {
    const kw = entry.productKeyword.toLowerCase().trim();
    if (!kw) return false;
    if (normalizedItem.includes(kw) || kw.includes(normalizedItem)) {
      return true;
    }
    const kwStem = kw.length >= 4 ? kw.slice(0, -1) : kw;
    return itemWords.some(
      (word) =>
        word.startsWith(kwStem) ||
        kw.startsWith(word.length >= 4 ? word.slice(0, -1) : word)
    );
  });

  return {
    whitelist: matches.filter((m) => m.listType === 'whitelist'),
    blacklist: matches.filter((m) => m.listType === 'blacklist'),
  };
}

/**
 * Determines whether a shopping list item has additional info and should display the "i" button.
 * Per user requirement: "Якщо немає додаткового інфо, тоді немає 'і'".
 */
export function hasItemAdditionalInfo(
  item: ShoppingItem,
  catalog: CatalogProduct[]
): {
  hasInfo: boolean;
  hasBlacklistWarning: boolean;
  hasWhitelistTip: boolean;
  whitelistMatches: CatalogProduct[];
  blacklistMatches: CatalogProduct[];
} {
  const { whitelist, blacklist } = findMatchingCatalogProducts(item.name, catalog);
  const hasPrice =
    (item.priceMode === 'exact' && item.priceExact > 0) ||
    (item.priceMode === 'range' && (item.priceMin > 0 || item.priceMax > 0));
  const hasComment = item.comment.trim().length > 0;
  const hasPhoto = item.photoUrl.trim().length > 0;
  const hasWhitelistTip = whitelist.length > 0;
  const hasBlacklistWarning = blacklist.length > 0;

  return {
    hasInfo:
      hasPrice ||
      hasComment ||
      hasPhoto ||
      hasWhitelistTip ||
      hasBlacklistWarning,
    hasBlacklistWarning,
    hasWhitelistTip,
    whitelistMatches: whitelist,
    blacklistMatches: blacklist,
  };
}

/**
 * Compresses an uploaded image file from phone camera/gallery to a small valid JPEG data URL (<24.5KB)
 * so it fits within Firestore document and rule size limits without truncating the base64 stream.
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        const attempts: Array<{ maxDim: number; quality: number }> = [
          { maxDim: 420, quality: 0.72 },
          { maxDim: 340, quality: 0.62 },
          { maxDim: 280, quality: 0.55 },
          { maxDim: 240, quality: 0.48 },
          { maxDim: 180, quality: 0.38 },
        ];

        let bestDataUrl = '';
        for (const { maxDim, quality } of attempts) {
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxDim) {
              height = Math.max(1, Math.round((height * maxDim) / width));
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.max(1, Math.round((width * maxDim) / height));
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          bestDataUrl = canvas.toDataURL('image/jpeg', quality);
          if (bestDataUrl.length <= 24500) {
            resolve(bestDataUrl);
            return;
          }
        }

        resolve(bestDataUrl);
      };
      img.onerror = () => reject(new Error('Не вдалося завантажити фото'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Помилка читання файлу'));
    reader.readAsDataURL(file);
  });
}
