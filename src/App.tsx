import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { NativeGoogleAuth, WidgetBridge } from './nativeBridge';
import {
  onIdTokenChanged,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import {
  collection,
  query,
  where,
  limit,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocsFromServer,
  enableNetwork,
  waitForPendingWrites,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Plus,
  Check,
  Pencil,
  User as UserIcon,
  ThumbsUp,
  Ban,
  ShoppingBag,
  Layers,
  Sparkles,
  LogOut,
  Settings,
  Menu,
  MoreVertical,
  X,
  Smartphone,
  Copy,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Trash2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  db,
  auth,
  googleProvider,
  OperationType,
  handleFirestoreError,
  bounceFirestoreNetwork,
} from './firebase';
import { fetchCloudViaRest } from './firestoreRest';
import {
  ShoppingList,
  ShoppingItem,
  CatalogProduct,
  FamilyContact,
  CategoryKey,
  CategoryMeta,
  ListColorKey,
  PriceMode,
  WidgetSettings,
  FabPosition,
  LIST_COLORS,
  loadStoredCategories,
  saveStoredCategories,
  loadWidgetSettings,
  saveWidgetSettings,
  loadFabPosition,
  saveFabPosition,
  getCategoryDotClass,
  getCategoryHexColor,
  hasItemAdditionalInfo,
} from './types';
import { ItemInfoModal } from './components/ItemInfoModal';
import { EditItemModal } from './components/EditItemModal';
import { ShareModal } from './components/ShareModal';
import { ListSettingsModal } from './components/ListSettingsModal';
import { CatalogSection } from './components/CatalogSection';
import { FamilySection } from './components/FamilySection';
import { RoundedSelectField } from './components/RoundedSelectField';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useBodyScrollLock } from './hooks/useBodyScrollLock';
import { useSwipeToDismiss } from './hooks/useSwipeToDismiss';

type ActiveSection = 'lists' | 'whitelist' | 'blacklist' | 'settings';


interface AndroidCertHint {
  packageName?: string;
  sha1?: string;
  sha256?: string;
}

const STORAGE_INIT_KEY = 'kupykhliba_initialized_v1';
const STORAGE_LISTS_KEY = 'kupykhliba_local_lists_v1';
const STORAGE_ITEMS_KEY = 'kupykhliba_local_items_v1';
const STORAGE_CATALOG_KEY = 'kupykhliba_local_catalog_v1';
const STORAGE_SELECTED_LIST_KEY = 'kupykhliba_selected_list_v1';
const STORAGE_LAST_UID_KEY = 'kupykhliba_last_uid_v1';
const STORAGE_CLOUD_CACHE_PREFIX = 'kupykhliba_cloud_cache_v1_';

const INITIAL_DEMO_LISTS: ShoppingList[] = [
  {
    id: 'test_list_initial',
    title: 'Тестовий',
    color: 'amber',
    ownerId: 'local_user',
    ownerName: 'Я',
    isSharedWithFamily: false,
    familyTags: [],
    memberIds: ['local_user'],
  },
];

const INITIAL_DEMO_CATALOG: CatalogProduct[] = [];

const INITIAL_DEMO_ITEMS: ShoppingItem[] = [
  {
    id: 'test_item_bread',
    listId: 'test_list_initial',
    ownerId: 'local_user',
    memberIds: ['local_user'],
    name: 'Хліб',
    quantity: '',
    category: 'food',
    completed: false,
    comment: '',
    photoUrl: '',
    priceMode: 'none',
    priceExact: 0,
    priceMin: 0,
    priceMax: 0,
  },
  {
    id: 'test_item_milk',
    listId: 'test_list_initial',
    ownerId: 'local_user',
    memberIds: ['local_user'],
    name: 'Молоко',
    quantity: '',
    category: 'food',
    completed: false,
    comment: '',
    photoUrl: '',
    priceMode: 'none',
    priceExact: 0,
    priceMin: 0,
    priceMax: 0,
  },
  {
    id: 'test_item_cheese',
    listId: 'test_list_initial',
    ownerId: 'local_user',
    memberIds: ['local_user'],
    name: 'Сир',
    quantity: '',
    category: 'food',
    completed: false,
    comment: '',
    photoUrl: '',
    priceMode: 'none',
    priceExact: 0,
    priceMin: 0,
    priceMax: 0,
  },
];

function loadInitialLocalState(): {
  lists: ShoppingList[];
  items: ShoppingItem[];
  catalog: CatalogProduct[];
  selectedListId: string;
} {
  try {
    const isInitialized =
      window.localStorage.getItem(STORAGE_INIT_KEY) === 'true';
    const rawLists = window.localStorage.getItem(STORAGE_LISTS_KEY);
    const rawItems = window.localStorage.getItem(STORAGE_ITEMS_KEY);
    const rawCatalog = window.localStorage.getItem(STORAGE_CATALOG_KEY);
    const savedSelected = window.localStorage.getItem(
      STORAGE_SELECTED_LIST_KEY
    );

    // Once initialized (or if local lists were ever saved), never re-add the starter list
    if (isInitialized || rawLists !== null) {
      const parsedLists = rawLists ? JSON.parse(rawLists) : [];
      const parsedItems = rawItems ? JSON.parse(rawItems) : [];
      const parsedCatalog = rawCatalog ? JSON.parse(rawCatalog) : [];

      const safeLists: ShoppingList[] = Array.isArray(parsedLists)
        ? parsedLists
        : [];
      const safeItems: ShoppingItem[] = Array.isArray(parsedItems)
        ? parsedItems
        : [];
      const safeCatalog: CatalogProduct[] = Array.isArray(parsedCatalog)
        ? parsedCatalog
        : [];

      let nextSelected = 'ALL';
      if (
        savedSelected === 'ALL' ||
        (savedSelected && safeLists.some((l) => l.id === savedSelected))
      ) {
        nextSelected = savedSelected;
      } else if (safeLists.length > 0) {
        nextSelected = safeLists[0].id;
      }

      if (!isInitialized) {
        window.localStorage.setItem(STORAGE_INIT_KEY, 'true');
      }

      return {
        lists: safeLists,
        items: safeItems,
        catalog: safeCatalog,
        selectedListId: nextSelected,
      };
    }

    // First-ever launch: seed once with "Тестовий" (Хліб, Молоко, Сир) and persist immediately
    window.localStorage.setItem(
      STORAGE_LISTS_KEY,
      JSON.stringify(INITIAL_DEMO_LISTS)
    );
    window.localStorage.setItem(
      STORAGE_ITEMS_KEY,
      JSON.stringify(INITIAL_DEMO_ITEMS)
    );
    window.localStorage.setItem(
      STORAGE_CATALOG_KEY,
      JSON.stringify(INITIAL_DEMO_CATALOG)
    );
    window.localStorage.setItem(
      STORAGE_SELECTED_LIST_KEY,
      INITIAL_DEMO_LISTS[0].id
    );
    window.localStorage.setItem(STORAGE_INIT_KEY, 'true');

    return {
      lists: INITIAL_DEMO_LISTS,
      items: INITIAL_DEMO_ITEMS,
      catalog: INITIAL_DEMO_CATALOG,
      selectedListId: INITIAL_DEMO_LISTS[0].id,
    };
  } catch {
    return {
      lists: INITIAL_DEMO_LISTS,
      items: INITIAL_DEMO_ITEMS,
      catalog: INITIAL_DEMO_CATALOG,
      selectedListId: INITIAL_DEMO_LISTS[0].id,
    };
  }
}

interface CachedCloudState {
  lists: ShoppingList[];
  items: ShoppingItem[];
  catalog: CatalogProduct[];
  contacts?: FamilyContact[];
  selectedListId?: string;
  lastSyncedAt?: number;
}

function getLastSignedInUid(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_LAST_UID_KEY);
  } catch {
    return null;
  }
}

function setLastSignedInUid(uid: string | null) {
  try {
    if (uid) {
      window.localStorage.setItem(STORAGE_LAST_UID_KEY, uid);
    } else {
      window.localStorage.removeItem(STORAGE_LAST_UID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function loadCachedCloudState(uid: string): CachedCloudState | null {
  try {
    const raw = window.localStorage.getItem(
      `${STORAGE_CLOUD_CACHE_PREFIX}${uid}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedCloudState>;
    return {
      lists: Array.isArray(parsed.lists) ? parsed.lists : [],
      items: Array.isArray(parsed.items) ? parsed.items : [],
      catalog: Array.isArray(parsed.catalog) ? parsed.catalog : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      selectedListId:
        typeof parsed.selectedListId === 'string'
          ? parsed.selectedListId
          : undefined,
      lastSyncedAt:
        typeof parsed.lastSyncedAt === 'number' && parsed.lastSyncedAt > 0
          ? parsed.lastSyncedAt
          : undefined,
    };
  } catch {
    return null;
  }
}

function saveCachedCloudState(uid: string, state: CachedCloudState) {
  try {
    window.localStorage.setItem(
      `${STORAGE_CLOUD_CACHE_PREFIX}${uid}`,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizePublicName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withoutEmailDomain = trimmed.includes('@')
    ? trimmed.split('@')[0].trim()
    : trimmed;
  return withoutEmailDomain.slice(0, 80);
}

function buildPublicDisplayName(firebaseUser: User): string {
  const fromDisplay = sanitizePublicName(firebaseUser.displayName);
  if (fromDisplay) return fromDisplay;
  const fromEmailPrefix = sanitizePublicName(firebaseUser.email);
  if (fromEmailPrefix) return fromEmailPrefix;
  return 'Учасник';
}

function extractUpdatedAtMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object') {
    const ts = val as {
      toMillis?: () => number;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof ts.toMillis === 'function') {
      return ts.toMillis();
    }
    if (typeof ts.seconds === 'number') {
      return ts.seconds * 1000 + Math.round((ts.nanoseconds || 0) / 1e6);
    }
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function formatUpdatedTimeLabel(ts: number): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return '';
  const date = new Date(ts);
  const now = new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return `${hh}:${mm}`;
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mo} ${hh}:${mm}`;
}

export default function App() {
  const { isInstallable, install } = usePWAInstall();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Active Navigation Tab
  const [activeSection, setActiveSection] = useState<ActiveSection>('lists');
  const [settingsResetTick, setSettingsResetTick] = useState(0);
  const [widgetSettingsOpenTick, setWidgetSettingsOpenTick] = useState(0);
  const [initialSettingsSubSection, setInitialSettingsSubSection] = useState<
    'widget' | null
  >(null);

  const clearInitialSettingsSubSection = useCallback(() => {
    setInitialSettingsSubSection(null);
    setWidgetSettingsOpenTick(0);
  }, []);

  const openSettingsSection = () => {
    setInitialSettingsSubSection(null);
    setWidgetSettingsOpenTick(0);
    if (activeSection === 'settings') {
      setSettingsResetTick((t) => t + 1);
    } else {
      setActiveSection('settings');
    }
  };

  // Dynamic Categories state (editable in Settings / Gear tab)
  const [categories, setCategories] = useState<CategoryMeta[]>(() =>
    loadStoredCategories()
  );

  const handleUpdateCategories = (nextCategories: CategoryMeta[]) => {
    setCategories(nextCategories);
    saveStoredCategories(nextCategories);
  };

  // Load persisted local data once (survives app restarts and APK updates)
  const [initialLocalState] = useState(loadInitialLocalState);
  const [initialLastUid] = useState(getLastSignedInUid);
  const [initialCloudCache] = useState(() =>
    initialLastUid ? loadCachedCloudState(initialLastUid) : null
  );

  // Selected Shopping List ID ('ALL' = Загальний список)
  const [selectedListId, setSelectedListId] = useState<string>(
    () =>
      initialCloudCache?.selectedListId ?? initialLocalState.selectedListId
  );

  // Burger menu & Three-dots menu & Header list switcher & Add product (+) modal & Account (person icon) modal state
  const [burgerOpen, setBurgerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [headerListMenuOpen, setHeaderListMenuOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [confirmClearPurchasedOpen, setConfirmClearPurchasedOpen] =
    useState(false);
  const [confirmDeleteList, setConfirmDeleteList] =
    useState<ShoppingList | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const headerListMenuRef = useRef<HTMLDivElement | null>(null);

  useBodyScrollLock(
    burgerOpen ||
      addProductOpen ||
      authModalOpen ||
      confirmClearPurchasedOpen ||
      Boolean(confirmDeleteList)
  );

  // Fixed floating '+' button horizontal alignment (left | center | right)
  const [fabPosition, setFabPosition] = useState<FabPosition>(() =>
    loadFabPosition()
  );

  const handleUpdateFabPosition = useCallback((next: FabPosition) => {
    setFabPosition(next);
    saveFabPosition(next);
  }, []);

  // Completed items bottom section collapse state
  const [completedExpanded, setCompletedExpanded] = useState<boolean>(() => {
    try {
      return (
        window.localStorage.getItem('kupykhliba_completed_expanded_v1') !==
        'false'
      );
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'kupykhliba_completed_expanded_v1',
        completedExpanded ? 'true' : 'false'
      );
    } catch {
      // ignore storage errors
    }
  }, [completedExpanded]);

  // Home screen widget appearance & target list settings
  const [widgetSettings, setWidgetSettings] = useState<WidgetSettings>(() =>
    loadWidgetSettings()
  );

  const handleUpdateWidgetSettings = useCallback((next: WidgetSettings) => {
    setWidgetSettings(next);
    saveWidgetSettings(next);
    if (Capacitor.isNativePlatform()) {
      void WidgetBridge.updateWidgetSettings(next).catch(() => {});
    }
  }, []);

  // Data state (Firestore + local phone cache when signed in, localStorage when signed out)
  const [cloudLists, setCloudLists] = useState<ShoppingList[]>(
    () => initialCloudCache?.lists ?? []
  );
  const [cloudItems, setCloudItems] = useState<ShoppingItem[]>(
    () => initialCloudCache?.items ?? []
  );
  const [cloudCatalog, setCloudCatalog] = useState<CatalogProduct[]>(
    () => initialCloudCache?.catalog ?? []
  );
  const [familyContacts, setFamilyContacts] = useState<FamilyContact[]>(
    () => initialCloudCache?.contacts ?? []
  );
  const [cloudListsLoaded, setCloudListsLoaded] = useState(false);
  const [cloudItemsLoaded, setCloudItemsLoaded] = useState(false);
  const [cloudCatalogLoaded, setCloudCatalogLoaded] = useState(false);
  const [cloudContactsLoaded, setCloudContactsLoaded] = useState(false);
  const [subItemsByList, setSubItemsByList] = useState<
    Record<string, ShoppingItem[]>
  >({});
  const [legacyItems, setLegacyItems] = useState<ShoppingItem[]>([]);
  const [legacyItemsLoaded, setLegacyItemsLoaded] = useState(false);
  const [loadedSubListIds, setLoadedSubListIds] = useState<
    Record<string, boolean>
  >({});
  const migratedLegacyIdsRef = useRef<Set<string>>(new Set());
  const cleanedLegacyIdsRef = useRef<Set<string>>(new Set());
  const syncedLegacyMembersRef = useRef<Record<string, string>>({});
  const syncedCatalogMembersRef = useRef<Record<string, string>>({});
  const syncedProfileRef = useRef<string>('');
  const discoveredContactAttemptRef = useRef<Set<string>>(new Set());
  const upgradedContactAttemptRef = useRef<Set<string>>(new Set());
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(
    () => initialCloudCache?.lastSyncedAt || Date.now()
  );

  const [demoLists, setDemoLists] = useState<ShoppingList[]>(
    () => initialLocalState.lists
  );
  const [demoItems, setDemoItems] = useState<ShoppingItem[]>(
    () => initialLocalState.items
  );
  const [demoCatalog, setDemoCatalog] = useState<CatalogProduct[]>(
    () => initialLocalState.catalog
  );

  const isCloudMode = Boolean(user) || (!authReady && Boolean(initialLastUid));

  // Persist local data to localStorage on every change
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_INIT_KEY, 'true');
      window.localStorage.setItem(STORAGE_LISTS_KEY, JSON.stringify(demoLists));
    } catch {
      // Ignore storage quota errors
    }
  }, [demoLists]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(demoItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [demoItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_CATALOG_KEY,
        JSON.stringify(demoCatalog)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [demoCatalog]);

  useEffect(() => {
    if (isCloudMode) return;
    try {
      window.localStorage.setItem(STORAGE_SELECTED_LIST_KEY, selectedListId);
    } catch {
      // Ignore storage quota errors
    }
  }, [isCloudMode, selectedListId]);

  // Quick-add product state (hidden behind '+'): defaults to 'food' ("Продукти")
  const [quickName, setQuickName] = useState('');
  const [quickQuantity, setQuickQuantity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('food');
  const [targetListForAllView, setTargetListForAllView] = useState<string>('');
  const [justAddedToast, setJustAddedToast] = useState<string | null>(null);
  const quickNameInputRef = useRef<HTMLInputElement | null>(null);
  const addModalOpenedAtRef = useRef<number>(0);
  const addProductSheetRef = useSwipeToDismiss({
    enabled: addProductOpen,
    onClose: () => setAddProductOpen(false),
  });
  const authModalSheetRef = useSwipeToDismiss({
    enabled: authModalOpen,
    onClose: () => setAuthModalOpen(false),
  });

  useEffect(() => {
    if (!addProductOpen) return;
    addModalOpenedAtRef.current = Date.now();
    const focusNameInput = () => {
      quickNameInputRef.current?.focus();
    };
    const rafId = window.requestAnimationFrame(focusNameInput);
    const t1 = window.setTimeout(focusNameInput, 80);
    const t2 = window.setTimeout(focusNameInput, 180);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [addProductOpen]);

  // Modals state
  const [infoModalItem, setInfoModalItem] = useState<ShoppingItem | null>(null);
  const [editModalItem, setEditModalItem] = useState<ShoppingItem | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [listModalOpen, setListModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<ShoppingList | null>(null);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const lastServerSyncAtRef = useRef<number>(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [androidCertHint, setAndroidCertHint] =
    useState<AndroidCertHint | null>(null);
  const [copiedCert, setCopiedCert] = useState(false);

  // Close 3-dots menu & header list switcher on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        moreMenuOpen &&
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
      if (
        headerListMenuOpen &&
        headerListMenuRef.current &&
        !headerListMenuRef.current.contains(e.target as Node)
      ) {
        setHeaderListMenuOpen(false);
      }
    };
    if (moreMenuOpen || headerListMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [moreMenuOpen, headerListMenuOpen]);

  const [idTokenTick, setIdTokenTick] = useState(0);
  const cachedIdTokenRef = useRef<{
    uid: string;
    token: string;
    expiresAt: number;
  } | null>(null);
  const widgetToggleGuardsRef = useRef<
    Map<string, { completed: boolean; updatedAt: number; expiresAt: number }>
  >(new Map());

  const applyWidgetToggleGuards = useCallback(
    (list: ShoppingItem[]): ShoppingItem[] => {
      const guards = widgetToggleGuardsRef.current;
      if (guards.size === 0) return list;
      const now = Date.now();
      let touched = false;
      const mapped = list.map((item) => {
        const g = guards.get(item.id);
        if (!g) return item;
        if (g.expiresAt <= now) {
          guards.delete(item.id);
          return item;
        }
        const serverTs = item.updatedAt || 0;
        if (serverTs > g.updatedAt + 3000) {
          guards.delete(item.id);
          return item;
        }
        if (serverTs >= g.updatedAt - 2000 && item.completed === g.completed) {
          guards.delete(item.id);
          return item;
        }
        if (item.completed !== g.completed || serverTs < g.updatedAt) {
          touched = true;
          return {
            ...item,
            completed: g.completed,
            updatedAt: Math.max(serverTs, g.updatedAt),
          };
        }
        return item;
      });
      return touched ? mapped : list;
    },
    []
  );

  // Auth & ID-token refresh listener (ensures widget always holds an up-to-date token)
  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setIdTokenTick((t) => t + 1);
      if (firebaseUser) {
        void firebaseUser
          .getIdTokenResult()
          .then((res) => {
            const parsedExp = Date.parse(res.expirationTime);
            cachedIdTokenRef.current = {
              uid: firebaseUser.uid,
              token: res.token || '',
              expiresAt: Number.isFinite(parsedExp) ? parsedExp : 0,
            };
            setIdTokenTick((t) => t + 1);
          })
          .catch(() => {});
        setLastSignedInUid(firebaseUser.uid);
        setAuthError(null);
        setAndroidCertHint(null);
        const cached = loadCachedCloudState(firebaseUser.uid);
        if (cached && firebaseUser.uid !== initialLastUid) {
          setCloudLists(cached.lists);
          setCloudItems(cached.items);
          setCloudCatalog(cached.catalog);
          setFamilyContacts(cached.contacts ?? []);
          if (cached.selectedListId) {
            setSelectedListId(cached.selectedListId);
          }
        }
      } else {
        cachedIdTokenRef.current = null;
        widgetToggleGuardsRef.current.clear();
        setLastSignedInUid(null);
        setCloudListsLoaded(false);
        setCloudItemsLoaded(false);
        setCloudCatalogLoaded(false);
        setCloudContactsLoaded(false);
        setFamilyContacts([]);
        setSubItemsByList({});
        setLegacyItems([]);
        setLegacyItemsLoaded(false);
        setLoadedSubListIds({});
        migratedLegacyIdsRef.current.clear();
        cleanedLegacyIdsRef.current.clear();
        syncedLegacyMembersRef.current = {};
        syncedCatalogMembersRef.current = {};
        syncedProfileRef.current = '';
        discoveredContactAttemptRef.current.clear();
        upgradedContactAttemptRef.current.clear();
      }
    });

    return unsubscribe;
  }, [initialLastUid]);

  // Firestore real-time listeners when authenticated (syncs in background; cached locally on phone)
  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;

    const listsQuery = query(
      collection(db, 'lists'),
      where('memberIds', 'array-contains', uid),
      limit(50)
    );
    const unsubLists = onSnapshot(
      listsQuery,
      (snap) => {
        const loaded: ShoppingList[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: data.title,
            color: data.color,
            ownerId: data.ownerId,
            ownerName: data.ownerName,
            isSharedWithFamily: data.isSharedWithFamily,
            familyTags: data.familyTags || [],
            memberIds: data.memberIds || [uid],
          };
        });
        setCloudLists(loaded);
        setCloudListsLoaded(true);
        setLastSyncedAt(Date.now());
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lists')
    );

    const legacyItemsQuery = query(
      collection(db, 'items'),
      where('memberIds', 'array-contains', uid),
      limit(200)
    );
    const unsubLegacyItems = onSnapshot(
      legacyItemsQuery,
      (snap) => {
        const loaded: ShoppingItem[] = snap.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' });
          const updatedAt =
            extractUpdatedAtMs(data.updatedAt) ||
            extractUpdatedAtMs(data.createdAt) ||
            0;
          return {
            id: d.id,
            listId: data.listId,
            ownerId: data.ownerId,
            memberIds: data.memberIds || [uid],
            name: data.name,
            quantity: data.quantity || '',
            category: data.category || 'food',
            completed: Boolean(data.completed),
            comment: data.comment || '',
            photoUrl: data.photoUrl || '',
            priceMode: data.priceMode || 'none',
            priceExact: Number(data.priceExact) || 0,
            priceMin: Number(data.priceMin) || 0,
            priceMax: Number(data.priceMax) || 0,
            updatedAt,
          };
        });
        setLegacyItems(applyWidgetToggleGuards(loaded));
        setLegacyItemsLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'items')
    );

    const catalogQuery = query(
      collection(db, 'catalog'),
      where('memberIds', 'array-contains', uid),
      limit(200)
    );
    const unsubCatalog = onSnapshot(
      catalogQuery,
      (snap) => {
        const loaded: CatalogProduct[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            memberIds: data.memberIds || [uid],
            listType: data.listType,
            productKeyword: data.productKeyword,
            brandTitle: data.brandTitle,
            category: data.category || 'food',
            note: data.note || '',
            photoUrl: data.photoUrl || '',
            priceText: data.priceText || '',
          };
        });
        setCloudCatalog(loaded);
        setCloudCatalogLoaded(true);
        setLastSyncedAt(Date.now());
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'catalog')
    );

    const contactsQuery = query(
      collection(db, 'users', uid, 'contacts'),
      limit(50)
    );
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snap) => {
        const loaded: FamilyContact[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: typeof data.ownerId === 'string' ? data.ownerId : uid,
            contactUid:
              typeof data.contactUid === 'string' ? data.contactUid : d.id,
            name:
              typeof data.name === 'string' && data.name.trim()
                ? data.name.trim()
                : 'Учасник',
          };
        });
        setFamilyContacts(loaded);
        setCloudContactsLoaded(true);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/contacts`)
    );

    return () => {
      unsubLists();
      unsubLegacyItems();
      unsubCatalog();
      unsubContacts();
    };
  }, [authReady, uid]);

  // Publish non-PII public display name so shared family members can recognize us by UID
  const ensureOwnPublicProfile = useCallback(async (firebaseUser: User) => {
    const publicName = buildPublicDisplayName(firebaseUser);
    const key = `${firebaseUser.uid}:${publicName}`;
    if (syncedProfileRef.current === key) return;
    syncedProfileRef.current = key;
    try {
      const profileRef = doc(db, 'userProfiles', firebaseUser.uid);
      const snap = await getDoc(profileRef);
      if (!snap.exists()) {
        await setDoc(profileRef, {
          uid: firebaseUser.uid,
          displayName: publicName,
          updatedAt: serverTimestamp(),
        });
      } else if (snap.data()?.displayName !== publicName) {
        await updateDoc(profileRef, {
          displayName: publicName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      syncedProfileRef.current = '';
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void ensureOwnPublicProfile(user);
  }, [authReady, user, ensureOwnPublicProfile]);

  // Auto-remember people from any shared list so subsequent lists can be shared with a single tap
  useEffect(() => {
    if (!authReady || !uid || !cloudListsLoaded || !cloudContactsLoaded) return;

    const existingByUid = new Map(
      familyContacts.map((c) => [c.contactUid, c])
    );
    const candidates = new Map<string, string>();

    for (const list of cloudLists) {
      if (list.ownerId && list.ownerId !== uid) {
        const ownerFallback =
          sanitizePublicName(list.ownerName) ||
          `Учасник (${list.title.slice(0, 24)})`;
        if (!candidates.has(list.ownerId)) {
          candidates.set(list.ownerId, ownerFallback);
        }
      }
      for (const memberUid of list.memberIds || []) {
        if (!memberUid || memberUid === uid) continue;
        if (!candidates.has(memberUid)) {
          const fallback =
            list.ownerId === memberUid
              ? sanitizePublicName(list.ownerName) ||
                `Учасник (${list.title.slice(0, 24)})`
              : `Учасник (${list.title.slice(0, 24)})`;
          candidates.set(memberUid, fallback);
        }
      }
    }

    for (const [otherUid, fallbackName] of candidates.entries()) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(otherUid)) continue;
      const attemptKey = `${uid}:${otherUid}`;
      const existing = existingByUid.get(otherUid);

      if (!existing) {
        if (discoveredContactAttemptRef.current.has(attemptKey)) continue;
        discoveredContactAttemptRef.current.add(attemptKey);
        void (async () => {
          try {
            let resolvedName = fallbackName;
            const profileSnap = await getDoc(
              doc(db, 'userProfiles', otherUid)
            ).catch(() => null);
            const fromProfile = sanitizePublicName(
              profileSnap?.data()?.displayName
            );
            if (fromProfile) {
              resolvedName = fromProfile;
            }
            const finalName = resolvedName.slice(0, 80) || 'Учасник';
            await setDoc(doc(db, 'users', uid, 'contacts', otherUid), {
              ownerId: uid,
              contactUid: otherUid,
              name: finalName,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // ignore transient discovery failure
          }
        })();
      } else if (existing.name.startsWith('Учасник')) {
        if (upgradedContactAttemptRef.current.has(attemptKey)) continue;
        upgradedContactAttemptRef.current.add(attemptKey);
        void (async () => {
          try {
            const profileSnap = await getDoc(
              doc(db, 'userProfiles', otherUid)
            ).catch(() => null);
            const realName = sanitizePublicName(
              profileSnap?.data()?.displayName
            );
            if (
              realName &&
              !realName.startsWith('Учасник') &&
              realName !== existing.name
            ) {
              await updateDoc(doc(db, 'users', uid, 'contacts', otherUid), {
                name: realName.slice(0, 80),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // ignore transient upgrade failure
          }
        })();
      }
    }
  }, [authReady, uid, cloudListsLoaded, cloudContactsLoaded, cloudLists, familyContacts]);

  const cloudListIdsKey = useMemo(
    () =>
      cloudLists
        .map((l) => l.id)
        .sort()
        .join('|'),
    [cloudLists]
  );

  // Subscribe to /lists/{listId}/items for every accessible list so all members see all items (including pre-join & offline items)
  useEffect(() => {
    if (!authReady || !uid) return;

    const activeIds = cloudListIdsKey
      ? cloudListIdsKey.split('|').slice(0, 50)
      : [];
    const activeSet = new Set(activeIds);

    setSubItemsByList((prev) => {
      const next: Record<string, ShoppingItem[]> = {};
      let changed = false;
      for (const k of Object.keys(prev)) {
        if (activeSet.has(k)) {
          next[k] = prev[k];
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    setLoadedSubListIds((prev) => {
      const next: Record<string, boolean> = {};
      let changed = false;
      for (const k of Object.keys(prev)) {
        if (activeSet.has(k)) {
          next[k] = prev[k];
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    const unsubs = activeIds.map((listId) => {
      const subQuery = query(
        collection(db, 'lists', listId, 'items'),
        limit(500)
      );
      return onSnapshot(
        subQuery,
        (snap) => {
          const loaded: ShoppingItem[] = snap.docs.map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' });
            const updatedAt =
              extractUpdatedAtMs(data.updatedAt) ||
              extractUpdatedAtMs(data.createdAt) ||
              0;
            return {
              id: d.id,
              listId: data.listId || listId,
              ownerId: data.ownerId,
              memberIds: data.memberIds || [uid],
              name: data.name,
              quantity: data.quantity || '',
              category: data.category || 'food',
              completed: Boolean(data.completed),
              comment: data.comment || '',
              photoUrl: data.photoUrl || '',
              priceMode: data.priceMode || 'none',
              priceExact: Number(data.priceExact) || 0,
              priceMin: Number(data.priceMin) || 0,
              priceMax: Number(data.priceMax) || 0,
              updatedAt,
            };
          });
          setSubItemsByList((prev) => ({
            ...prev,
            [listId]: applyWidgetToggleGuards(loaded),
          }));
          setLoadedSubListIds((prev) =>
            prev[listId] ? prev : { ...prev, [listId]: true }
          );
          setLastSyncedAt(Date.now());
        },
        (err) =>
          handleFirestoreError(err, OperationType.LIST, `lists/${listId}/items`)
      );
    });

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, uid, cloudListIdsKey]);

  const allSubListsLoaded = useMemo(() => {
    if (!cloudListsLoaded) return false;
    return cloudLists.slice(0, 50).every((l) => Boolean(loadedSubListIds[l.id]));
  }, [cloudListsLoaded, cloudLists, loadedSubListIds]);

  // Merge subcollection items + legacy items without clearing cached items before initial snapshots resolve
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!cloudListsLoaded || !legacyItemsLoaded || !allSubListsLoaded) return;

    const validListIds = new Set(cloudLists.map((l) => l.id));
    const mergedMap = new Map<string, ShoppingItem>();

    for (const list of cloudLists) {
      const listItems = subItemsByList[list.id] || [];
      for (const item of listItems) {
        mergedMap.set(item.id, item);
      }
    }

    for (const item of legacyItems) {
      if (validListIds.has(item.listId) && !mergedMap.has(item.id)) {
        mergedMap.set(item.id, item);
      }
    }

    setCloudItems(Array.from(mergedMap.values()));
    setCloudItemsLoaded(true);
  }, [
    authReady,
    uid,
    cloudListsLoaded,
    legacyItemsLoaded,
    allSubListsLoaded,
    cloudLists,
    subItemsByList,
    legacyItems,
  ]);

  // Background migration of legacy /items docs into /lists/{listId}/items + memberIds repair for older clients
  useEffect(() => {
    if (
      !authReady ||
      !uid ||
      !cloudListsLoaded ||
      !legacyItemsLoaded ||
      !allSubListsLoaded
    ) {
      return;
    }

    const listById = new Map(cloudLists.map((l) => [l.id, l]));
    const subIds = new Set<string>();
    for (const arr of Object.values(subItemsByList)) {
      for (const it of arr) subIds.add(it.id);
    }

    for (const item of legacyItems) {
      const parentList = listById.get(item.listId);
      if (!parentList) continue;

      if (subIds.has(item.id)) {
        if (!cleanedLegacyIdsRef.current.has(item.id)) {
          cleanedLegacyIdsRef.current.add(item.id);
          void deleteDoc(doc(db, 'items', item.id)).catch(() => {
            cleanedLegacyIdsRef.current.delete(item.id);
          });
        }
        continue;
      }

      const targetMembers = parentList.memberIds.slice(0, 10);

      if (
        item.ownerId === uid &&
        !migratedLegacyIdsRef.current.has(item.id)
      ) {
        migratedLegacyIdsRef.current.add(item.id);
        void setDoc(doc(db, 'lists', item.listId, 'items', item.id), {
          listId: item.listId,
          ownerId: item.ownerId,
          memberIds: targetMembers,
          name: item.name,
          quantity: item.quantity,
          category: item.category,
          completed: item.completed,
          comment: item.comment,
          photoUrl: item.photoUrl,
          priceMode: item.priceMode,
          priceExact: item.priceExact,
          priceMin: item.priceMin,
          priceMax: item.priceMax,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
          .then(() => {
            if (!cleanedLegacyIdsRef.current.has(item.id)) {
              cleanedLegacyIdsRef.current.add(item.id);
              return deleteDoc(doc(db, 'items', item.id)).catch(() => {
                cleanedLegacyIdsRef.current.delete(item.id);
              });
            }
          })
          .catch(() => {
            migratedLegacyIdsRef.current.delete(item.id);
          });
        continue;
      }

      const itemMembersKey = [...item.memberIds].sort().join('|');
      const listMembersKey = [...targetMembers].sort().join('|');
      if (
        itemMembersKey !== listMembersKey &&
        syncedLegacyMembersRef.current[item.id] !== listMembersKey
      ) {
        syncedLegacyMembersRef.current[item.id] = listMembersKey;
        void updateDoc(doc(db, 'items', item.id), {
          memberIds: targetMembers,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          delete syncedLegacyMembersRef.current[item.id];
        });
      }
    }
  }, [
    authReady,
    uid,
    cloudListsLoaded,
    legacyItemsLoaded,
    allSubListsLoaded,
    cloudLists,
    subItemsByList,
    legacyItems,
  ]);

  const sharedFamilyMemberIds = useMemo(() => {
    if (!uid) return [];
    const set = new Set<string>([uid]);
    for (const list of cloudLists) {
      if (!list.isSharedWithFamily) continue;
      if (list.ownerId && /^[a-zA-Z0-9_-]{1,128}$/.test(list.ownerId)) {
        set.add(list.ownerId);
      }
      for (const memberUid of list.memberIds || []) {
        if (memberUid && /^[a-zA-Z0-9_-]{1,128}$/.test(memberUid)) {
          set.add(memberUid);
        }
      }
    }
    return Array.from(set).slice(0, 10);
  }, [uid, cloudLists]);

  // Keep "Смачне" / "Не брати" catalog entries shared with family collaborators of shared lists
  useEffect(() => {
    if (!authReady || !uid || !cloudListsLoaded || !cloudCatalogLoaded) return;

    for (const entry of cloudCatalog) {
      if (entry.ownerId !== uid) continue;
      const targetMembers = [
        entry.ownerId,
        ...sharedFamilyMemberIds.filter((id) => id !== entry.ownerId),
      ].slice(0, 10);
      const currentKey = [...(entry.memberIds || [])].sort().join('|');
      const targetKey = [...targetMembers].sort().join('|');
      if (
        currentKey !== targetKey &&
        syncedCatalogMembersRef.current[entry.id] !== targetKey
      ) {
        syncedCatalogMembersRef.current[entry.id] = targetKey;
        void updateDoc(doc(db, 'catalog', entry.id), {
          memberIds: targetMembers,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          delete syncedCatalogMembersRef.current[entry.id];
        });
      }
    }
  }, [
    authReady,
    uid,
    cloudListsLoaded,
    cloudCatalogLoaded,
    cloudCatalog,
    sharedFamilyMemberIds,
  ]);

  const showSyncToast = useCallback((ok: boolean, text: string) => {
    setSyncFeedback({ ok, text });
    window.setTimeout(() => {
      setSyncFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const reportBackgroundWriteError = useCallback(
    (err: unknown, op: OperationType, path: string) => {
      const errObj = err as { code?: string; message?: string };
      const msg = (errObj?.message || '').toLowerCase();
      if (
        errObj?.code === 'unavailable' ||
        msg.includes('offline') ||
        msg.includes('network')
      ) {
        return;
      }
      console.error(`Firestore ${op} error at ${path}:`, err);
      showSyncToast(
        false,
        'Помилка синхронізації змін. Перевірте інтернет або перезайдіть в акаунт.'
      );
    },
    [showSyncToast]
  );

  const syncInFlightRef = useRef<Promise<void> | null>(null);
  const writeFlushInFlightRef = useRef<Promise<void> | null>(null);

  const flushPendingWritesWithRecovery = useCallback(async () => {
    if (!authReady || !uid) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (writeFlushInFlightRef.current) return writeFlushInFlightRef.current;

    const task = (async () => {
      let timerId: number | null = null;
      try {
        const result = await Promise.race([
          waitForPendingWrites(db).then(() => 'flushed' as const),
          new Promise<'timeout'>((resolve) => {
            timerId = window.setTimeout(() => resolve('timeout'), 4000);
          }),
        ]);
        if (result === 'timeout') {
          await bounceFirestoreNetwork();
          await Promise.race([
            waitForPendingWrites(db).catch(() => {}),
            new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
          ]);
        }
      } catch {
        // ignore transient offline/network errors
      } finally {
        if (timerId !== null) window.clearTimeout(timerId);
      }
    })().finally(() => {
      if (writeFlushInFlightRef.current === task) {
        writeFlushInFlightRef.current = null;
      }
    });

    writeFlushInFlightRef.current = task;
    return task;
  }, [authReady, uid]);

  // Force-sync from Firestore server on foreground resume, reconnect, or manual tap (handles VPN/Doze WebChannel stalls)
  const syncCloudFromServer = useCallback(
    async (manual = false, forceBackground = false) => {
      if (!authReady || !uid) return;
      const now = Date.now();
      const minIntervalMs = forceBackground ? 1200 : 3500;
      if (!manual && now - lastServerSyncAtRef.current < minIntervalMs) {
        return;
      }
      if (syncInFlightRef.current) {
        if (manual) setSyncingNow(true);
        try {
          await syncInFlightRef.current;
        } finally {
          if (manual) setSyncingNow(false);
        }
        return;
      }

      const syncStartedAt = Date.now();
      if (manual) {
        setSyncingNow(true);
      }

      const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string) =>
        new Promise<T>((resolve, reject) => {
          const timer = window.setTimeout(
            () => reject(new Error(`${label} timeout`)),
            ms
          );
          promise.then(
            (val) => {
              window.clearTimeout(timer);
              resolve(val);
            },
            (err) => {
              window.clearTimeout(timer);
              reject(err);
            }
          );
        });

      const runSync = async () => {
        try {
          await enableNetwork(db).catch(() => {});

          const listsSnap = await withTimeout(
            getDocsFromServer(
              query(
                collection(db, 'lists'),
                where('memberIds', 'array-contains', uid),
                limit(50)
              )
            ),
            6000,
            'lists'
          );
          const freshLists: ShoppingList[] = listsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title,
              color: data.color,
              ownerId: data.ownerId,
              ownerName: data.ownerName,
              isSharedWithFamily: data.isSharedWithFamily,
              familyTags: data.familyTags || [],
              memberIds: data.memberIds || [uid],
            };
          });
          setCloudLists(freshLists);
          setCloudListsLoaded(true);

          const subSettled = await Promise.allSettled(
            freshLists.slice(0, 50).map(async (list) => ({
              listId: list.id,
              snap: await withTimeout(
                getDocsFromServer(
                  query(collection(db, 'lists', list.id, 'items'), limit(500))
                ),
                6000,
                `lists/${list.id}/items`
              ),
            }))
          );
          const [legacySettled, catalogSettled] = await Promise.allSettled([
            withTimeout(
              getDocsFromServer(
                query(
                  collection(db, 'items'),
                  where('memberIds', 'array-contains', uid),
                  limit(200)
                )
              ),
              6000,
              'items'
            ),
            withTimeout(
              getDocsFromServer(
                query(
                  collection(db, 'catalog'),
                  where('memberIds', 'array-contains', uid),
                  limit(200)
                )
              ),
              6000,
              'catalog'
            ),
          ]);

          const hasRejectedSub = subSettled.some((r) => r.status === 'rejected');
          if (
            hasRejectedSub ||
            legacySettled.status === 'rejected' ||
            catalogSettled.status === 'rejected'
          ) {
            throw new Error('Partial Firestore SDK sync stall');
          }

          const nextSubMap: Record<string, ShoppingItem[]> = {};
          const nextLoadedSub: Record<string, boolean> = {};
          for (const settled of subSettled) {
            if (settled.status !== 'fulfilled') continue;
            const { listId, snap } = settled.value;
            nextLoadedSub[listId] = true;
            const mappedSub = snap.docs.map((d) => {
              const data = d.data({ serverTimestamps: 'estimate' });
              const updatedAt =
                extractUpdatedAtMs(data.updatedAt) ||
                extractUpdatedAtMs(data.createdAt) ||
                0;
              return {
                id: d.id,
                listId: data.listId || listId,
                ownerId: data.ownerId,
                memberIds: data.memberIds || [uid],
                name: data.name,
                quantity: data.quantity || '',
                category: data.category || 'food',
                completed: Boolean(data.completed),
                comment: data.comment || '',
                photoUrl: data.photoUrl || '',
                priceMode: data.priceMode || 'none',
                priceExact: Number(data.priceExact) || 0,
                priceMin: Number(data.priceMin) || 0,
                priceMax: Number(data.priceMax) || 0,
                updatedAt,
              };
            });
            nextSubMap[listId] = applyWidgetToggleGuards(mappedSub);
          }
          setSubItemsByList((prev) => ({ ...prev, ...nextSubMap }));
          setLoadedSubListIds((prev) => ({ ...prev, ...nextLoadedSub }));

          const mappedLegacy = legacySettled.value.docs.map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' });
            const updatedAt =
              extractUpdatedAtMs(data.updatedAt) ||
              extractUpdatedAtMs(data.createdAt) ||
              0;
            return {
              id: d.id,
              listId: data.listId,
              ownerId: data.ownerId,
              memberIds: data.memberIds || [uid],
              name: data.name,
              quantity: data.quantity || '',
              category: data.category || 'food',
              completed: Boolean(data.completed),
              comment: data.comment || '',
              photoUrl: data.photoUrl || '',
              priceMode: data.priceMode || 'none',
              priceExact: Number(data.priceExact) || 0,
              priceMin: Number(data.priceMin) || 0,
              priceMax: Number(data.priceMax) || 0,
              updatedAt,
            };
          });
          setLegacyItems(applyWidgetToggleGuards(mappedLegacy));
          setLegacyItemsLoaded(true);

          setCloudCatalog(
            catalogSettled.value.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ownerId: data.ownerId,
                memberIds: data.memberIds || [uid],
                listType: data.listType,
                productKeyword: data.productKeyword,
                brandTitle: data.brandTitle,
                category: data.category || 'food',
                note: data.note || '',
                photoUrl: data.photoUrl || '',
                priceText: data.priceText || '',
              };
            })
          );
          setCloudCatalogLoaded(true);
          const doneAt = Date.now();
          lastServerSyncAtRef.current = doneAt;
          setLastSyncedAt(doneAt);

          if (manual) {
            showSyncToast(true, 'Список оновлено з хмари');
          }
        } catch (sdkErr) {
          // Kick stalled Firestore WebChannel / long-polling transport and pull directly over REST
          const currentUser = auth.currentUser;
          if (
            currentUser &&
            (typeof navigator === 'undefined' || navigator.onLine !== false)
          ) {
            void bounceFirestoreNetwork();
            try {
              const restData = await fetchCloudViaRest(
                currentUser,
                applyWidgetToggleGuards
              );
              setCloudLists(restData.lists);
              setCloudListsLoaded(true);
              setSubItemsByList((prev) => ({
                ...prev,
                ...restData.subItemsByList,
              }));
              setLoadedSubListIds((prev) => ({
                ...prev,
                ...restData.loadedSubListIds,
              }));
              setLegacyItems(restData.legacyItems);
              setLegacyItemsLoaded(true);
              setCloudCatalog(restData.catalog);
              setCloudCatalogLoaded(true);
              const doneAt = Date.now();
              lastServerSyncAtRef.current = doneAt;
              setLastSyncedAt(doneAt);

              if (manual) {
                showSyncToast(true, 'Список оновлено з хмари');
              }
              return;
            } catch {
              // Fall through to offline / error toast handling
            }
          }

          if (manual) {
            const errObj = sdkErr as { code?: string; message?: string };
            const msg = (errObj?.message || '').toLowerCase();
            if (
              errObj?.code === 'unavailable' ||
              msg.includes('offline') ||
              msg.includes('network') ||
              msg.includes('timeout')
            ) {
              showSyncToast(false, 'Немає інтернету — працюємо офлайн');
            } else {
              showSyncToast(false, 'Не вдалося оновити зараз. Спробуйте пізніше.');
            }
          }
        } finally {
          if (manual) {
            const elapsed = Date.now() - syncStartedAt;
            if (elapsed < 450) {
              await new Promise((resolve) =>
                window.setTimeout(resolve, 450 - elapsed)
              );
            }
            setSyncingNow(false);
          }
        }
      };

      const promise = runSync().finally(() => {
        if (syncInFlightRef.current === promise) {
          syncInFlightRef.current = null;
        }
      });
      syncInFlightRef.current = promise;
      return promise;
    },
    [authReady, uid, showSyncToast, applyWidgetToggleGuards]
  );

  // Persist cloud data snapshot locally on phone so next launch renders instantly (0ms)
  useEffect(() => {
    if (!uid) return;
    if (
      !cloudListsLoaded &&
      !cloudItemsLoaded &&
      !cloudCatalogLoaded &&
      cloudLists.length === 0 &&
      cloudItems.length === 0
    ) {
      return;
    }
    saveCachedCloudState(uid, {
      lists: cloudLists,
      items: cloudItems,
      catalog: cloudCatalog,
      contacts: familyContacts,
      selectedListId,
      lastSyncedAt,
    });
  }, [
    uid,
    cloudLists,
    cloudItems,
    cloudCatalog,
    familyContacts,
    selectedListId,
    cloudListsLoaded,
    cloudItemsLoaded,
    cloudCatalogLoaded,
  ]);

  const lists = isCloudMode ? cloudLists : demoLists;
  const items = isCloudMode ? cloudItems : demoItems;
  const catalog = isCloudMode ? cloudCatalog : demoCatalog;

  // Keep selectedListId valid without resetting cached selection during initial cloud sync
  useEffect(() => {
    if (isCloudMode && !cloudListsLoaded && lists.length === 0) {
      return;
    }
    if (lists.length === 0) {
      if (selectedListId !== 'ALL') {
        setSelectedListId('ALL');
      }
      if (targetListForAllView !== '') {
        setTargetListForAllView('');
      }
      return;
    }
    if (
      selectedListId !== 'ALL' &&
      !lists.some((l) => l.id === selectedListId)
    ) {
      setSelectedListId(lists[0].id);
    }
    if (!lists.some((l) => l.id === targetListForAllView)) {
      setTargetListForAllView(lists[0].id);
    }
  }, [
    lists,
    selectedListId,
    targetListForAllView,
    isCloudMode,
    cloudListsLoaded,
  ]);

  const activeList = useMemo(
    () => lists.find((l) => l.id === selectedListId) || null,
    [lists, selectedListId]
  );

  const visibleItems = useMemo(() => {
    if (selectedListId === 'ALL') return items;
    return items.filter((i) => i.listId === selectedListId);
  }, [items, selectedListId]);

  const activeVisibleItems = useMemo(
    () => visibleItems.filter((i) => !i.completed),
    [visibleItems]
  );

  const completedVisibleItems = useMemo(
    () =>
      visibleItems
        .filter((i) => i.completed)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [visibleItems]
  );

  const purchasedItemsInView = completedVisibleItems;

  const lastUpdatedLabel = useMemo(() => {
    let latest = lastSyncedAt;
    for (const item of visibleItems) {
      if (item.updatedAt && item.updatedAt > latest) {
        latest = item.updatedAt;
      }
    }
    return formatUpdatedTimeLabel(latest);
  }, [lastSyncedAt, visibleItems]);

  // Calculate estimated budget summary for visible items
  const budgetSummary = useMemo(() => {
    let minTotal = 0;
    let maxTotal = 0;
    let pricedCount = 0;
    for (const item of visibleItems) {
      if (item.completed) continue;
      if (item.priceMode === 'exact' && item.priceExact > 0) {
        minTotal += item.priceExact;
        maxTotal += item.priceExact;
        pricedCount++;
      } else if (
        item.priceMode === 'range' &&
        (item.priceMin > 0 || item.priceMax > 0)
      ) {
        minTotal += item.priceMin > 0 ? item.priceMin : item.priceMax;
        maxTotal += item.priceMax > 0 ? item.priceMax : item.priceMin;
        pricedCount++;
      }
    }
    return { minTotal, maxTotal, pricedCount };
  }, [visibleItems]);

  // Include any categories used by items even if user deleted them from settings
  const renderCategories = useMemo(() => {
    const knownKeys = new Set(categories.map((c) => c.key));
    const extra: CategoryMeta[] = [];
    for (const it of visibleItems) {
      if (!knownKeys.has(it.category)) {
        knownKeys.add(it.category);
        extra.push({
          key: it.category,
          label: 'Інше',
          shortLabel: 'Інше',
          headerBgClass:
            'bg-indigo-100/90 dark:bg-indigo-950/60 border-indigo-200/90 dark:border-indigo-800/70',
          headerTextClass: 'text-indigo-900 dark:text-indigo-200',
          keywords: [],
        });
      }
    }
    return [...categories, ...extra];
  }, [categories, visibleItems]);

  // Sync active + completed items snapshot and auth config to native Android Home Screen Widget
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !authReady) return;

    let authConfig: {
      apiKey: string;
      projectId: string;
      databaseId: string;
      refreshToken: string;
      uid: string;
      idToken?: string;
      idTokenExpiresAt?: number;
    } | null = null;

    if (user) {
      const cachedToken =
        cachedIdTokenRef.current?.uid === user.uid
          ? cachedIdTokenRef.current
          : null;
      if (user.refreshToken || cachedToken?.token) {
        authConfig = {
          apiKey: firebaseConfig.apiKey,
          projectId: firebaseConfig.projectId,
          databaseId: firebaseConfig.firestoreDatabaseId,
          refreshToken: user.refreshToken || '',
          uid: user.uid,
          idToken: cachedToken?.token || '',
          idTokenExpiresAt: cachedToken?.expiresAt || 0,
        };
      }

      if (
        !cachedToken?.token ||
        !cachedToken.expiresAt ||
        cachedToken.expiresAt < Date.now() + 60000
      ) {
        void user
          .getIdTokenResult()
          .then((tokenRes) => {
            const parsedExp = Date.parse(tokenRes.expirationTime);
            const nextToken = tokenRes.token || '';
            const nextExp = Number.isFinite(parsedExp) ? parsedExp : 0;
            cachedIdTokenRef.current = {
              uid: user.uid,
              token: nextToken,
              expiresAt: nextExp,
            };
            if (user.refreshToken || nextToken) {
              void WidgetBridge.syncWidgetData({
                activeListId: selectedListId,
                lists: [],
                items: [],
                authOnly: true,
                authConfig: {
                  apiKey: firebaseConfig.apiKey,
                  projectId: firebaseConfig.projectId,
                  databaseId: firebaseConfig.firestoreDatabaseId,
                  refreshToken: user.refreshToken || '',
                  uid: user.uid,
                  idToken: nextToken,
                  idTokenExpiresAt: nextExp,
                },
              }).catch(() => {});
            }
          })
          .catch(() => {});
      }
    }

    // Do not overwrite the widget's cached lists/items on cold boot before cloud snapshots settle
    if (isCloudMode && (!cloudListsLoaded || !cloudItemsLoaded)) {
      if (authConfig) {
        void WidgetBridge.syncWidgetData({
          activeListId: selectedListId,
          lists: [],
          items: [],
          authOnly: true,
          authConfig,
        }).catch(() => {});
      }
      return;
    }

    const allCategoriesForWidget = [...categories];
    const knownWidgetCatKeys = new Set(
      allCategoriesForWidget.map((c) => c.key)
    );
    for (const it of items) {
      if (!knownWidgetCatKeys.has(it.category)) {
        knownWidgetCatKeys.add(it.category);
        allCategoriesForWidget.push({
          key: it.category,
          label: 'Інше',
          shortLabel: 'Інше',
          headerBgClass:
            'bg-indigo-100/90 dark:bg-indigo-950/60 border-indigo-200/90 dark:border-indigo-800/70',
          headerTextClass: 'text-indigo-900 dark:text-indigo-200',
          keywords: [],
        });
      }
    }

    const catByKey = new Map(allCategoriesForWidget.map((c) => [c.key, c]));
    const catOrderByKey = new Map(
      allCategoriesForWidget.map((c, idx) => [c.key, idx])
    );
    const legacyIdsSet = new Set(legacyItems.map((i) => i.id));

    const sortedItemsPayload = [...items]
      .sort((a, b) => {
        const completedDiff = Number(a.completed) - Number(b.completed);
        if (completedDiff !== 0) return completedDiff;
        if (a.completed && b.completed) {
          const tsDiff = (b.updatedAt || 0) - (a.updatedAt || 0);
          if (tsDiff !== 0) return tsDiff;
        }
        const orderA =
          catOrderByKey.get(a.category) ?? allCategoriesForWidget.length;
        const orderB =
          catOrderByKey.get(b.category) ?? allCategoriesForWidget.length;
        return orderA - orderB;
      })
      .slice(0, 500)
      .map((i) => {
        const inSub =
          (subItemsByList[i.listId] || []).some((sub) => sub.id === i.id) ||
          !legacyIdsSet.has(i.id);
        const catMeta = catByKey.get(i.category);
        return {
          id: i.id,
          listId: i.listId,
          name: i.name,
          quantity: i.quantity || '',
          completed: Boolean(i.completed),
          categoryKey: i.category || 'food',
          categoryLabel: catMeta?.label || 'Інше',
          categoryColor: getCategoryHexColor(catMeta),
          categoryOrder:
            catOrderByKey.get(i.category) ?? allCategoriesForWidget.length,
          updatedAt: i.updatedAt || 0,
          inSub,
        };
      });

    const listsPayload = lists.map((l) => ({
      id: l.id,
      title: l.title,
    }));

    const categoriesPayload = allCategoriesForWidget.map((c, idx) => ({
      key: c.key,
      label: c.label,
      color: getCategoryHexColor(c),
      order: idx,
    }));

    // Synchronously push to native widget prefs so quick home-button exits never drop updates
    void WidgetBridge.syncWidgetData({
      activeListId: selectedListId,
      lists: listsPayload,
      items: sortedItemsPayload,
      categories: categoriesPayload,
      authConfig,
      authOnly: false,
    }).catch(() => {});
  }, [
    items,
    lists,
    selectedListId,
    categories,
    authReady,
    user,
    idTokenTick,
    subItemsByList,
    legacyItems,
    isCloudMode,
    cloudListsLoaded,
    cloudItemsLoaded,
  ]);

  // Reconcile toggles, settings, and quick-add action changed directly from Android home screen widget on app open/resume
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const listsRef = useRef(lists);
  listsRef.current = lists;
  const userRef = useRef(user);
  userRef.current = user;
  const authReadyRef = useRef(authReady);
  authReadyRef.current = authReady;
  const subItemsByListRef = useRef(subItemsByList);
  subItemsByListRef.current = subItemsByList;
  const legacyItemsRef = useRef(legacyItems);
  legacyItemsRef.current = legacyItems;
  const reconcileInFlightRef = useRef<Promise<void> | null>(null);

  const reconcileFromWidget = useCallback(
    async (alsoRefreshCloud = false) => {
      if (reconcileInFlightRef.current) {
        return reconcileInFlightRef.current;
      }

      const run = async () => {
        if (Capacitor.isNativePlatform() && authReadyRef.current) {
          try {
            const nativeSettings = await WidgetBridge.getWidgetSettings();
            if (nativeSettings && typeof nativeSettings.opacity === 'number') {
              const normalizedShowCompleted =
                nativeSettings.showCompleted !== false;
              setWidgetSettings((prev) => {
                if (
                  prev.opacity === nativeSettings.opacity &&
                  prev.fontSizeSp === nativeSettings.fontSizeSp &&
                  prev.theme === nativeSettings.theme &&
                  prev.pinnedListId === nativeSettings.pinnedListId &&
                  prev.showCompleted === normalizedShowCompleted
                ) {
                  return prev;
                }
                const updated: WidgetSettings = {
                  ...nativeSettings,
                  showCompleted: normalizedShowCompleted,
                };
                saveWidgetSettings(updated);
                return updated;
              });
            }

            const res = await WidgetBridge.consumePendingToggles();
            if (res?.openAddProduct) {
              setActiveSection('lists');
              if (listsRef.current.length === 0) {
                setEditingList(null);
                setListModalOpen(true);
              } else {
                setSelectedCategory('food');
                setAddProductOpen(true);
              }
            } else if (res?.openWidgetSettings) {
              setAddProductOpen(false);
              setInitialSettingsSubSection('widget');
              setWidgetSettingsOpenTick((t) => t + 1);
              setActiveSection('settings');
            }

            const toggles = res?.toggles;
            if (Array.isArray(toggles) && toggles.length > 0) {
              const toggleMap = new Map<
                string,
                {
                  completed: boolean;
                  updatedAt: number;
                  listId?: string;
                  inSub?: boolean;
                  syncedToCloud?: boolean;
                }
              >();
              for (const t of toggles) {
                if (
                  t &&
                  typeof t.id === 'string' &&
                  typeof t.completed === 'boolean'
                ) {
                  const safeUpdatedAt =
                    typeof t.updatedAt === 'number' && t.updatedAt > 0
                      ? t.updatedAt
                      : Date.now();
                  toggleMap.set(t.id, {
                    completed: t.completed,
                    updatedAt: safeUpdatedAt,
                    listId:
                      typeof t.listId === 'string' ? t.listId : undefined,
                    inSub:
                      typeof t.inSub === 'boolean' ? t.inSub : undefined,
                    syncedToCloud: Boolean(t.syncedToCloud),
                  });
                }
              }

              if (toggleMap.size > 0) {
                const activeUser = userRef.current;
                if (!activeUser) {
                  setDemoItems((prev) =>
                    prev.map((i) => {
                      const t = toggleMap.get(i.id);
                      return t
                        ? {
                            ...i,
                            completed: t.completed,
                            updatedAt: t.updatedAt,
                          }
                        : i;
                    })
                  );
                  const acks = Array.from(toggleMap.entries()).map(
                    ([id, t]) => ({ id, updatedAt: t.updatedAt })
                  );
                  await WidgetBridge.ackPendingToggles({ acks }).catch(
                    () => {}
                  );
                } else {
                  const guardExpiry = Date.now() + 18000;
                  for (const [id, t] of toggleMap.entries()) {
                    widgetToggleGuardsRef.current.set(id, {
                      completed: t.completed,
                      updatedAt: t.updatedAt,
                      expiresAt: guardExpiry,
                    });
                  }

                  // Apply optimistically to cloudItems, subItemsByList, and legacyItems
                  setCloudItems((prev) =>
                    prev.map((i) => {
                      const t = toggleMap.get(i.id);
                      return t
                        ? {
                            ...i,
                            completed: t.completed,
                            updatedAt: t.updatedAt,
                          }
                        : i;
                    })
                  );
                  setSubItemsByList((prev) => {
                    let changed = false;
                    const next: Record<string, ShoppingItem[]> = { ...prev };
                    for (const [listId, listArr] of Object.entries(prev)) {
                      let listChanged = false;
                      const updatedArr = listArr.map((i) => {
                        const t = toggleMap.get(i.id);
                        if (t) {
                          listChanged = true;
                          return {
                            ...i,
                            completed: t.completed,
                            updatedAt: t.updatedAt,
                          };
                        }
                        return i;
                      });
                      if (listChanged) {
                        next[listId] = updatedArr;
                        changed = true;
                      }
                    }
                    return changed ? next : prev;
                  });
                  setLegacyItems((prev) =>
                    prev.map((i) => {
                      const t = toggleMap.get(i.id);
                      return t
                        ? {
                            ...i,
                            completed: t.completed,
                            updatedAt: t.updatedAt,
                          }
                        : i;
                    })
                  );

                  const acksToConfirm: Array<{
                    id: string;
                    updatedAt: number;
                  }> = [];
                  const writePromises: Promise<void>[] = [];
                  let hadAlreadySyncedToggle = false;

                  for (const [itemId, t] of toggleMap.entries()) {
                    if (t.syncedToCloud) {
                      hadAlreadySyncedToggle = true;
                      acksToConfirm.push({ id: itemId, updatedAt: t.updatedAt });
                      continue;
                    }

                    const matchedItem = itemsRef.current.find(
                      (i) => i.id === itemId
                    );
                    const listId = matchedItem?.listId || t.listId;
                    const inSub =
                      (listId &&
                        (subItemsByListRef.current[listId] || []).some(
                          (i) => i.id === itemId
                        )) ||
                      t.inSub === true;
                    const inLegacy =
                      legacyItemsRef.current.some((i) => i.id === itemId) ||
                      t.inSub === false;

                    const itemOps: Promise<boolean>[] = [];
                    if (listId && (inSub || !inLegacy)) {
                      itemOps.push(
                        updateDoc(doc(db, 'lists', listId, 'items', itemId), {
                          completed: t.completed,
                          updatedAt: serverTimestamp(),
                        })
                          .then(() => true)
                          .catch((err) => {
                            reportBackgroundWriteError(
                              err,
                              OperationType.UPDATE,
                              `lists/${listId}/items/${itemId}`
                            );
                            return false;
                          })
                      );
                    }
                    if (inLegacy) {
                      itemOps.push(
                        updateDoc(doc(db, 'items', itemId), {
                          completed: t.completed,
                          updatedAt: serverTimestamp(),
                        })
                          .then(() => true)
                          .catch((err) => {
                            reportBackgroundWriteError(
                              err,
                              OperationType.UPDATE,
                              `items/${itemId}`
                            );
                            return false;
                          })
                      );
                    }

                    if (itemOps.length > 0) {
                      writePromises.push(
                        Promise.all(itemOps).then((results) => {
                          if (results.some(Boolean)) {
                            acksToConfirm.push({
                              id: itemId,
                              updatedAt: t.updatedAt,
                            });
                          }
                        })
                      );
                    } else {
                      acksToConfirm.push({ id: itemId, updatedAt: t.updatedAt });
                    }
                  }

                  if (writePromises.length > 0) {
                    await Promise.all(writePromises);
                  }
                  if (acksToConfirm.length > 0) {
                    await WidgetBridge.ackPendingToggles({
                      acks: acksToConfirm,
                    }).catch(() => {});
                  }
                  if (hadAlreadySyncedToggle || alsoRefreshCloud) {
                    void syncCloudFromServer(false, hadAlreadySyncedToggle);
                    return;
                  }
                }
              }
            }
          } catch {
            // ignore bridge errors on non-Android platforms
          }
        }

        if (alsoRefreshCloud) {
          void flushPendingWritesWithRecovery();
          void syncCloudFromServer(false, true);
        }
      };

      const promise = run().finally(() => {
        if (reconcileInFlightRef.current === promise) {
          reconcileInFlightRef.current = null;
        }
      });
      reconcileInFlightRef.current = promise;
      return promise;
    },
    [syncCloudFromServer, reportBackgroundWriteError, flushPendingWritesWithRecovery]
  );

  useEffect(() => {
    if (!authReady) return;
    void reconcileFromWidget(Boolean(uid));
  }, [authReady, uid, reconcileFromWidget]);

  useEffect(() => {
    if (!authReady) return;
    const handleForegroundSync = () => {
      if (document.visibilityState === 'visible') {
        void reconcileFromWidget(Boolean(uid));
      }
    };
    const handleForceResumeSync = () => {
      void reconcileFromWidget(Boolean(uid));
    };
    const handleOnline = () => {
      void flushPendingWritesWithRecovery();
      void reconcileFromWidget(Boolean(uid));
    };

    document.addEventListener('visibilitychange', handleForegroundSync);
    document.addEventListener('resume', handleForceResumeSync);
    window.addEventListener('kupykhlibaResume', handleForceResumeSync);
    window.addEventListener('pageshow', handleForceResumeSync);
    window.addEventListener('focus', handleForegroundSync);
    window.addEventListener('online', handleOnline);
    return () => {
      document.removeEventListener('visibilitychange', handleForegroundSync);
      document.removeEventListener('resume', handleForceResumeSync);
      window.removeEventListener('kupykhlibaResume', handleForceResumeSync);
      window.removeEventListener('pageshow', handleForceResumeSync);
      window.removeEventListener('focus', handleForegroundSync);
      window.removeEventListener('online', handleOnline);
    };
  }, [authReady, uid, reconcileFromWidget, flushPendingWritesWithRecovery]);

  // Handlers
  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    setAndroidCertHint(null);
    setCopiedCert(false);

    try {
      if (Capacitor.isNativePlatform()) {
        const res = await NativeGoogleAuth.signIn({
          serverClientId: firebaseConfig.oAuthClientId,
        });
        const credential = GoogleAuthProvider.credential(res.idToken);
        await signInWithCredential(auth, credential);
        setAuthModalOpen(false);
        return;
      }

      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
    } catch (err: unknown) {
      const errorObj = err as {
        code?: string;
        message?: string;
        data?: {
          statusCode?: number;
          packageName?: string;
          sha1?: string;
          sha256?: string;
        };
      };
      const code = String(errorObj?.code || '');
      const statusCode = errorObj?.data?.statusCode;

      if (Capacitor.isNativePlatform()) {
        if (code === '12501' || statusCode === 12501) {
          setAuthError('Вхід через Google скасовано.');
        } else if (code === '7' || statusCode === 7) {
          setAuthError(
            'Немає підключення до інтернету. Перевірте мережу та спробуйте ще раз.'
          );
        } else if (code === '10' || statusCode === 10) {
          setAuthError(
            'Для входу через Google у цьому APK потрібно додати SHA-1 відбиток підпису додатку в налаштування Firebase.'
          );
          if (errorObj?.data?.sha1 || errorObj?.data?.sha256) {
            setAndroidCertHint({
              packageName: errorObj.data.packageName,
              sha1: errorObj.data.sha1,
              sha256: errorObj.data.sha256,
            });
          }
        } else {
          setAuthError(
            errorObj?.message ||
              `Не вдалося увійти через Google (${code || 'невідома помилка'}).`
          );
        }
        return;
      }

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        setAuthError(
          'Браузер заблокував спливаюче вікно входу Google. Дозвольте спливаючі вікна для цього сайту або відкрийте додаток у звичайній вкладці браузера Chrome.'
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError('Вікно входу було закрито до завершення авторизації.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Домен «${window.location.hostname}» не дозволено для авторизації в Firebase Authentication.`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(
          'Помилка мережі. Перевірте інтернет-з’єднання та спробуйте ще раз.'
        );
      } else {
        console.error('Sign-in error:', err);
        setAuthError(
          `Не вдалося увійти через Google${code ? ` (${code})` : ''}.`
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSeedStarterData = async () => {
    if (!user) return;
    setSeedingCloud(true);
    try {
      const listId1 = makeId('list');
      const ownerName = (user.displayName || user.email || 'Власник').slice(
        0,
        80
      );

      await setDoc(doc(db, 'lists', listId1), {
        title: 'Тестовий',
        color: 'amber',
        ownerId: user.uid,
        ownerName,
        isSharedWithFamily: false,
        familyTags: [],
        memberIds: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const starterNames = ['Хліб', 'Молоко', 'Сир'];

      for (const name of starterNames) {
        const iid = makeId('item');
        await setDoc(doc(db, 'lists', listId1, 'items', iid), {
          listId: listId1,
          ownerId: user.uid,
          memberIds: [user.uid],
          name,
          quantity: '',
          category: 'food' as CategoryKey,
          completed: false,
          comment: '',
          photoUrl: '',
          priceMode: 'none' as PriceMode,
          priceExact: 0,
          priceMin: 0,
          priceMax: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setSelectedListId(listId1);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'lists');
    } finally {
      setSeedingCloud(false);
    }
  };

  // Fast item addition from '+' modal: left=name, right=quantity, bottom=category dropdown (default 'food')
  const handleQuickAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = quickName.trim().slice(0, 120);
    if (!cleanName) return;

    const targetListId =
      selectedListId === 'ALL'
        ? targetListForAllView || lists[0]?.id
        : selectedListId;
    const targetList = lists.find((l) => l.id === targetListId);
    if (!targetList) return;

    const finalCategory: CategoryKey =
      selectedCategory || categories[0]?.key || 'food';
    const cleanQty = quickQuantity.trim().slice(0, 40);

    setQuickName('');
    setQuickQuantity('');
    window.requestAnimationFrame(() => quickNameInputRef.current?.focus());
    setJustAddedToast(`Додано «${cleanName}»`);
    setTimeout(() => setJustAddedToast(null), 2000);

    const now = Date.now();
    if (!user) {
      setDemoItems((prev) => [
        {
          id: makeId('demo_item'),
          listId: targetList.id,
          ownerId: 'demo_user',
          memberIds: ['demo_user'],
          name: cleanName,
          quantity: cleanQty,
          category: finalCategory,
          completed: false,
          comment: '',
          photoUrl: '',
          priceMode: 'none',
          priceExact: 0,
          priceMin: 0,
          priceMax: 0,
          updatedAt: now,
        },
        ...prev,
      ]);
      return;
    }

    const newId = makeId('item');
    const optimisticItem: ShoppingItem = {
      id: newId,
      listId: targetList.id,
      ownerId: user.uid,
      memberIds: targetList.memberIds.slice(0, 10),
      name: cleanName,
      quantity: cleanQty,
      category: finalCategory,
      completed: false,
      comment: '',
      photoUrl: '',
      priceMode: 'none',
      priceExact: 0,
      priceMin: 0,
      priceMax: 0,
      updatedAt: now,
    };
    setCloudItems((prev) => [optimisticItem, ...prev]);
    setSubItemsByList((prev) => ({
      ...prev,
      [targetList.id]: [optimisticItem, ...(prev[targetList.id] || [])],
    }));
    setLastSyncedAt(now);

    void (async () => {
      try {
        await setDoc(doc(db, 'lists', targetList.id, 'items', newId), {
          listId: targetList.id,
          ownerId: user.uid,
          memberIds: targetList.memberIds.slice(0, 10),
          name: cleanName,
          quantity: cleanQty,
          category: finalCategory,
          completed: false,
          comment: '',
          photoUrl: '',
          priceMode: 'none',
          priceExact: 0,
          priceMin: 0,
          priceMax: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportBackgroundWriteError(
          err,
          OperationType.CREATE,
          `lists/${targetList.id}/items/${newId}`
        );
      }
    })();
    void flushPendingWritesWithRecovery();
  };

  const handleToggleItemCompleted = async (item: ShoppingItem) => {
    const nextCompleted = !item.completed;
    const now = Date.now();
    widgetToggleGuardsRef.current.delete(item.id);
    if (!user) {
      setDemoItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, completed: nextCompleted, updatedAt: now }
            : i
        )
      );
      return;
    }

    const inSub = (subItemsByList[item.listId] || []).some(
      (i) => i.id === item.id
    );
    const inLegacy = legacyItems.some((i) => i.id === item.id);

    setCloudItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, completed: nextCompleted, updatedAt: now }
          : i
      )
    );
    setSubItemsByList((prev) => {
      const listArr = prev[item.listId];
      if (!listArr) return prev;
      return {
        ...prev,
        [item.listId]: listArr.map((i) =>
          i.id === item.id
            ? { ...i, completed: nextCompleted, updatedAt: now }
            : i
        ),
      };
    });
    setLegacyItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, completed: nextCompleted, updatedAt: now }
          : i
      )
    );
    setLastSyncedAt(now);
    void (async () => {
      if (inSub || !inLegacy) {
        try {
          await updateDoc(doc(db, 'lists', item.listId, 'items', item.id), {
            completed: nextCompleted,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.UPDATE,
            `lists/${item.listId}/items/${item.id}`
          );
        }
      }
      if (inLegacy) {
        try {
          await updateDoc(doc(db, 'items', item.id), {
            completed: nextCompleted,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.UPDATE,
            `items/${item.id}`
          );
        }
      }
    })();
    void flushPendingWritesWithRecovery();
  };

  const handleUpdateItemDetails = async (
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
  ) => {
    const now = Date.now();
    if (!user) {
      setDemoItems((prev) =>
        prev.map((i) =>
          i.id === itemId ? { ...i, ...updates, updatedAt: now } : i
        )
      );
      return;
    }

    const targetItem = cloudItems.find((i) => i.id === itemId);
    const targetListId = targetItem?.listId;
    const inSub = targetListId
      ? (subItemsByList[targetListId] || []).some((i) => i.id === itemId)
      : false;
    const inLegacy = legacyItems.some((i) => i.id === itemId);

    setCloudItems((prev) =>
      prev.map((i) =>
        i.id === itemId ? { ...i, ...updates, updatedAt: now } : i
      )
    );
    if (targetListId) {
      setSubItemsByList((prev) => {
        const listArr = prev[targetListId];
        if (!listArr) return prev;
        return {
          ...prev,
          [targetListId]: listArr.map((i) =>
            i.id === itemId ? { ...i, ...updates, updatedAt: now } : i
          ),
        };
      });
    }
    if (inLegacy) {
      setLegacyItems((prev) =>
        prev.map((i) =>
          i.id === itemId ? { ...i, ...updates, updatedAt: now } : i
        )
      );
    }
    setLastSyncedAt(now);
    void (async () => {
      if (targetListId && (inSub || !inLegacy)) {
        try {
          await updateDoc(doc(db, 'lists', targetListId, 'items', itemId), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.UPDATE,
            `lists/${targetListId}/items/${itemId}`
          );
        }
      }
      if (inLegacy) {
        try {
          await updateDoc(doc(db, 'items', itemId), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.UPDATE,
            `items/${itemId}`
          );
        }
      }
    })();
    void flushPendingWritesWithRecovery();
  };

  const handleDeleteItem = async (itemId: string) => {
    widgetToggleGuardsRef.current.delete(itemId);
    if (!user) {
      setDemoItems((prev) => prev.filter((i) => i.id !== itemId));
      return;
    }

    const targetItem = cloudItems.find((i) => i.id === itemId);
    const targetListId = targetItem?.listId;
    const inSub = targetListId
      ? (subItemsByList[targetListId] || []).some((i) => i.id === itemId)
      : false;
    const inLegacy = legacyItems.some((i) => i.id === itemId);

    setCloudItems((prev) => prev.filter((i) => i.id !== itemId));
    if (targetListId) {
      setSubItemsByList((prev) => {
        const listArr = prev[targetListId];
        if (!listArr) return prev;
        return {
          ...prev,
          [targetListId]: listArr.filter((i) => i.id !== itemId),
        };
      });
    }
    if (inLegacy) {
      setLegacyItems((prev) => prev.filter((i) => i.id !== itemId));
    }
    void (async () => {
      if (targetListId && (inSub || !inLegacy)) {
        try {
          await deleteDoc(doc(db, 'lists', targetListId, 'items', itemId));
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.DELETE,
            `lists/${targetListId}/items/${itemId}`
          );
        }
      }
      if (inLegacy) {
        try {
          await deleteDoc(doc(db, 'items', itemId));
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.DELETE,
            `items/${itemId}`
          );
        }
      }
    })();
    void flushPendingWritesWithRecovery();
  };

  // Three-dots menu action: Duplicate active list
  const handleDuplicateActiveList = async () => {
    if (!activeList) return;
    setMoreMenuOpen(false);
    const newTitle = `${activeList.title} (копія)`.slice(0, 80);
    const sourceItems = items.filter((i) => i.listId === activeList.id);

    if (!user) {
      const newListId = makeId('demo_list');
      const duplicatedList: ShoppingList = {
        ...activeList,
        id: newListId,
        title: newTitle,
      };
      const duplicatedItems: ShoppingItem[] = sourceItems.map((it) => ({
        ...it,
        id: makeId('demo_item'),
        listId: newListId,
      }));
      setDemoLists((prev) => [...prev, duplicatedList]);
      setDemoItems((prev) => [...duplicatedItems, ...prev]);
      setSelectedListId(newListId);
      return;
    }

    const newListId = makeId('list');
    const ownerName = (user.displayName || user.email || 'Власник').slice(
      0,
      80
    );
    const duplicatedList: ShoppingList = {
      id: newListId,
      title: newTitle,
      color: activeList.color,
      ownerId: user.uid,
      ownerName,
      isSharedWithFamily: activeList.isSharedWithFamily,
      familyTags: activeList.familyTags,
      memberIds: [user.uid],
    };
    const itemPairs = sourceItems.map((it) => ({
      newItemId: makeId('item'),
      it,
    }));
    const duplicatedItems: ShoppingItem[] = itemPairs.map(({ newItemId, it }) => ({
      ...it,
      id: newItemId,
      listId: newListId,
      ownerId: user.uid,
      memberIds: [user.uid],
    }));

    setCloudLists((prev) => [...prev, duplicatedList]);
    setCloudItems((prev) => [...duplicatedItems, ...prev]);
    setSubItemsByList((prev) => ({ ...prev, [newListId]: duplicatedItems }));
    setLoadedSubListIds((prev) => ({ ...prev, [newListId]: true }));
    setSelectedListId(newListId);

    void (async () => {
      try {
        await setDoc(doc(db, 'lists', newListId), {
          title: newTitle,
          color: activeList.color,
          ownerId: user.uid,
          ownerName,
          isSharedWithFamily: activeList.isSharedWithFamily,
          familyTags: activeList.familyTags,
          memberIds: [user.uid],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        for (const { newItemId, it } of itemPairs) {
          await setDoc(doc(db, 'lists', newListId, 'items', newItemId), {
            listId: newListId,
            ownerId: user.uid,
            memberIds: [user.uid],
            name: it.name,
            quantity: it.quantity,
            category: it.category,
            completed: it.completed,
            comment: it.comment,
            photoUrl: it.photoUrl,
            priceMode: it.priceMode,
            priceExact: it.priceExact,
            priceMin: it.priceMin,
            priceMax: it.priceMax,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `lists/${newListId}`);
      }
    })();
  };

  // Three-dots menu action: Clear purchased items
  const handleClearPurchased = async () => {
    setMoreMenuOpen(false);
    if (purchasedItemsInView.length === 0) return;

    if (!user) {
      const idsToRemove = new Set(purchasedItemsInView.map((i) => i.id));
      setDemoItems((prev) => prev.filter((i) => !idsToRemove.has(i.id)));
      return;
    }

    const toRemove = [...purchasedItemsInView];
    const idsToRemove = new Set(toRemove.map((i) => i.id));
    for (const id of idsToRemove) {
      widgetToggleGuardsRef.current.delete(id);
    }
    setCloudItems((prev) => prev.filter((i) => !idsToRemove.has(i.id)));
    setSubItemsByList((prev) => {
      const next: Record<string, ShoppingItem[]> = {};
      for (const [lid, arr] of Object.entries(prev)) {
        next[lid] = arr.filter((i) => !idsToRemove.has(i.id));
      }
      return next;
    });
    setLegacyItems((prev) => prev.filter((i) => !idsToRemove.has(i.id)));
    void (async () => {
      for (const item of toRemove) {
        const inSub = (subItemsByList[item.listId] || []).some(
          (i) => i.id === item.id
        );
        const inLegacy = legacyItems.some((i) => i.id === item.id);
        if (inSub || !inLegacy) {
          try {
            await deleteDoc(doc(db, 'lists', item.listId, 'items', item.id));
          } catch (err) {
            reportBackgroundWriteError(
              err,
              OperationType.DELETE,
              `lists/${item.listId}/items/${item.id}`
            );
          }
        }
        if (inLegacy) {
          try {
            await deleteDoc(doc(db, 'items', item.id));
          } catch (err) {
            reportBackgroundWriteError(
              err,
              OperationType.DELETE,
              `items/${item.id}`
            );
          }
        }
      }
    })();
    void flushPendingWritesWithRecovery();
  };

  const handleSaveListSettings = async (data: {
    title: string;
    color: ListColorKey;
    isSharedWithFamily: boolean;
    familyTags: string[];
    memberIds?: string[];
  }) => {
    if (!user) {
      if (editingList) {
        setDemoLists((prev) =>
          prev.map((l) => (l.id === editingList.id ? { ...l, ...data } : l))
        );
      } else {
        const newList: ShoppingList = {
          id: makeId('list'),
          title: data.title,
          color: data.color,
          isSharedWithFamily: data.isSharedWithFamily,
          familyTags: data.familyTags,
          ownerId: 'local_user',
          ownerName: 'Я',
          memberIds: ['local_user'],
        };
        setDemoLists((prev) => [...prev, newList]);
        setSelectedListId(newList.id);
      }
      return;
    }

    if (editingList) {
      if (editingList.ownerId !== user.uid) {
        showSyncToast(
          false,
          'Налаштування та доступ цього списку може змінювати лише його власник'
        );
        return;
      }
      const targetId = editingList.id;
      const baseMembers = Array.isArray(data.memberIds)
        ? data.memberIds
        : editingList.memberIds;
      const nextMemberIds = data.isSharedWithFamily
        ? Array.from(
            new Set([
              editingList.ownerId,
              ...baseMembers.filter((id) => id && id !== editingList.ownerId),
            ])
          ).slice(0, 10)
        : [editingList.ownerId];

      setCloudLists((prev) =>
        prev.map((l) =>
          l.id === targetId
            ? {
                ...l,
                title: data.title,
                color: data.color,
                isSharedWithFamily: data.isSharedWithFamily,
                familyTags: data.familyTags,
                memberIds: nextMemberIds,
              }
            : l
        )
      );
      void (async () => {
        try {
          await updateDoc(doc(db, 'lists', targetId), {
            title: data.title,
            color: data.color,
            isSharedWithFamily: data.isSharedWithFamily,
            familyTags: data.familyTags,
            memberIds: nextMemberIds,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.UPDATE,
            `lists/${targetId}`
          );
        }
      })();
      void flushPendingWritesWithRecovery();
    } else {
      const newId = makeId('list');
      const ownerName = buildPublicDisplayName(user);
      const baseMembers = Array.isArray(data.memberIds) ? data.memberIds : [];
      const nextMemberIds = data.isSharedWithFamily
        ? Array.from(
            new Set([
              user.uid,
              ...baseMembers.filter((id) => id && id !== user.uid),
            ])
          ).slice(0, 10)
        : [user.uid];

      const newList: ShoppingList = {
        id: newId,
        title: data.title,
        color: data.color,
        isSharedWithFamily: data.isSharedWithFamily,
        familyTags: data.familyTags,
        ownerId: user.uid,
        ownerName,
        memberIds: nextMemberIds,
      };
      setCloudLists((prev) => [...prev, newList]);
      setSelectedListId(newId);
      void (async () => {
        try {
          await setDoc(doc(db, 'lists', newId), {
            title: data.title,
            color: data.color,
            ownerId: user.uid,
            ownerName,
            isSharedWithFamily: data.isSharedWithFamily,
            familyTags: data.familyTags,
            memberIds: nextMemberIds,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportBackgroundWriteError(
            err,
            OperationType.CREATE,
            `lists/${newId}`
          );
        }
      })();
      void flushPendingWritesWithRecovery();
    }
  };

  const handleRenameFamilyContact = async (
    contactUid: string,
    nextName: string
  ) => {
    const clean = nextName.trim().slice(0, 80);
    if (!clean || !user) return;
    setFamilyContacts((prev) =>
      prev.map((c) =>
        c.contactUid === contactUid ? { ...c, name: clean } : c
      )
    );
    try {
      await updateDoc(doc(db, 'users', user.uid, 'contacts', contactUid), {
        name: clean,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      reportBackgroundWriteError(
        err,
        OperationType.UPDATE,
        `users/${user.uid}/contacts/${contactUid}`
      );
    }
  };

  const handleDeleteFamilyContact = async (contactUid: string) => {
    if (!user) return;
    setFamilyContacts((prev) =>
      prev.filter((c) => c.contactUid !== contactUid)
    );
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'contacts', contactUid));
    } catch (err) {
      reportBackgroundWriteError(
        err,
        OperationType.DELETE,
        `users/${user.uid}/contacts/${contactUid}`
      );
    }
  };

  const handleDeleteList = async (listId: string) => {
    if (!user) {
      const remaining = demoLists.filter((l) => l.id !== listId);
      setDemoLists(remaining);
      setDemoItems((prev) => prev.filter((i) => i.listId !== listId));
      if (selectedListId === listId) {
        setSelectedListId(remaining[0]?.id || 'ALL');
      }
      return;
    }

    const remaining = cloudLists.filter((l) => l.id !== listId);
    const itemsToClean = (subItemsByList[listId] || []).map((i) => i.id);
    const legacyToClean = legacyItems
      .filter((i) => i.listId === listId)
      .map((i) => i.id);
    setCloudLists(remaining);
    setCloudItems((prev) => prev.filter((i) => i.listId !== listId));
    if (selectedListId === listId) {
      setSelectedListId(remaining[0]?.id || 'ALL');
    }
    void (async () => {
      try {
        for (const iid of itemsToClean) {
          await deleteDoc(doc(db, 'lists', listId, 'items', iid)).catch(
            () => {}
          );
        }
        for (const iid of legacyToClean) {
          await deleteDoc(doc(db, 'items', iid)).catch(() => {});
        }
        await deleteDoc(doc(db, 'lists', listId));
      } catch (err) {
        reportBackgroundWriteError(
          err,
          OperationType.DELETE,
          `lists/${listId}`
        );
      }
    })();
    void flushPendingWritesWithRecovery();
  };

  const handleAddCatalogProduct = async (data: {
    listType: 'whitelist' | 'blacklist';
    productKeyword: string;
    brandTitle: string;
    category: CategoryKey;
    note: string;
    photoUrl: string;
    priceText: string;
  }) => {
    if (!user) {
      setDemoCatalog((prev) => [
        {
          id: makeId('cat'),
          ownerId: 'demo_user',
          memberIds: ['demo_user'],
          ...data,
        },
        ...prev,
      ]);
      return;
    }

    const newId = makeId('cat');
    const catalogMembers =
      sharedFamilyMemberIds.length > 0 ? sharedFamilyMemberIds : [user.uid];
    setCloudCatalog((prev) => [
      {
        id: newId,
        ownerId: user.uid,
        memberIds: catalogMembers,
        ...data,
      },
      ...prev,
    ]);
    void (async () => {
      try {
        await setDoc(doc(db, 'catalog', newId), {
          ownerId: user.uid,
          memberIds: catalogMembers,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportBackgroundWriteError(
          err,
          OperationType.CREATE,
          `catalog/${newId}`
        );
      }
    })();
  };

  const handleUpdateCatalogProduct = async (
    id: string,
    updates: {
      productKeyword: string;
      brandTitle: string;
      category: CategoryKey;
      note: string;
      photoUrl: string;
      priceText: string;
    }
  ) => {
    if (!user) {
      setDemoCatalog((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
      );
      return;
    }

    setCloudCatalog((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
    void (async () => {
      try {
        await updateDoc(doc(db, 'catalog', id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportBackgroundWriteError(
          err,
          OperationType.UPDATE,
          `catalog/${id}`
        );
      }
    })();
  };

  const handleDeleteCatalogProduct = async (id: string) => {
    if (!user) {
      setDemoCatalog((prev) => prev.filter((c) => c.id !== id));
      return;
    }

    setCloudCatalog((prev) => prev.filter((c) => c.id !== id));
    void (async () => {
      try {
        await deleteDoc(doc(db, 'catalog', id));
      } catch (err) {
        reportBackgroundWriteError(
          err,
          OperationType.DELETE,
          `catalog/${id}`
        );
      }
    })();
  };

  const handleJoinListByCode = async (
    code: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanCode = code.trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanCode)) {
      return { ok: false, message: 'Невірний формат коду списку.' };
    }
    if (!user) {
      return {
        ok: false,
        message:
          'Натисніть на іконку профілю у верхньому правому куті та увійдіть через Google, щоб приєднувати сімейні списки.',
      };
    }

    try {
      const ref = doc(db, 'lists', cleanCode);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { ok: false, message: 'Список за цим кодом не знайдено.' };
      }
      const data = snap.data();
      if (!data.isSharedWithFamily) {
        return {
          ok: false,
          message: 'Власник закрив сімейний доступ до цього списку.',
        };
      }
      const currentMembers: string[] = Array.isArray(data.memberIds)
        ? data.memberIds
        : [];
      if (currentMembers.includes(user.uid)) {
        return { ok: true, message: 'Ви вже маєте доступ до цього списку!' };
      }
      if (currentMembers.length >= 10) {
        return {
          ok: false,
          message: 'Досягнуто ліміт учасників сім’ї (10 осіб).',
        };
      }
      const updatedMembers = [...currentMembers, user.uid];
      await ensureOwnPublicProfile(user);
      await updateDoc(ref, {
        memberIds: updatedMembers,
        updatedAt: serverTimestamp(),
      });
      if (
        typeof data.ownerId === 'string' &&
        data.ownerId &&
        data.ownerId !== user.uid &&
        !familyContacts.some((c) => c.contactUid === data.ownerId)
      ) {
        const ownerContactName =
          sanitizePublicName(data.ownerName) || 'Власник списку';
        void setDoc(doc(db, 'users', user.uid, 'contacts', data.ownerId), {
          ownerId: user.uid,
          contactUid: data.ownerId,
          name: ownerContactName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      const joinedList: ShoppingList = {
        id: cleanCode,
        title: data.title,
        color: data.color,
        ownerId: data.ownerId,
        ownerName: data.ownerName,
        isSharedWithFamily: Boolean(data.isSharedWithFamily),
        familyTags: Array.isArray(data.familyTags) ? data.familyTags : [],
        memberIds: updatedMembers,
      };
      setCloudLists((prev) =>
        prev.some((l) => l.id === cleanCode) ? prev : [...prev, joinedList]
      );
      setSelectedListId(cleanCode);
      return {
        ok: true,
        message: `Список «${data.title}» успішно підключено до вашого акаунту!`,
      };
    } catch (err) {
      const errObj = err as { code?: string; message?: string };
      const msg = (errObj?.message || '').toLowerCase();
      if (
        errObj?.code === 'unavailable' ||
        msg.includes('offline') ||
        msg.includes('network')
      ) {
        return {
          ok: false,
          message:
            'Немає з’язку з інтернетом. Спробуйте приєднатися до списку, коли з’явиться мережа.',
        };
      }
      handleFirestoreError(err, OperationType.UPDATE, `lists/${cleanCode}`);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12">
      {/* Top Bar: Burger menu on left of КупиХліба + App Icon, Nav Links in center, Person icon (Auth) on right */}
      <header className="sticky top-0 z-30 min-h-14 pt-[env(safe-area-inset-top)] w-full bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Burger menu button on the left of App Icon + КупиХліба wordmark */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setBurgerOpen(true)}
            aria-label="Відкрити меню списків"
            title="Змінити список покупок"
            className="min-w-[42px] min-h-[42px] -ml-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-100 flex items-center justify-center transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('lists');
            }}
            className="flex items-center gap-2 min-w-0"
          >
            <img
              src="/app-icon.png"
              alt="КупиХліба"
              className="w-8 h-8 rounded-xl bg-white p-0.5 border border-stone-200/80 dark:border-stone-700 object-contain shrink-0 shadow-2xs"
            />
            <span className="text-base sm:text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100 truncate">
              КупиХліба
            </span>
          </a>
        </div>

        {/* Zone 2: Navigation links (Desktop) with Gear icon for Settings */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-400">
          <button
            type="button"
            onClick={() => setActiveSection('lists')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'lists'
                ? 'text-stone-900 dark:text-stone-100 underline underline-offset-8 decoration-2 decoration-amber-600 font-semibold'
                : 'hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            Список покупок
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('whitelist')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'whitelist'
                ? 'text-stone-900 dark:text-stone-100 underline underline-offset-8 decoration-2 decoration-emerald-600 font-semibold'
                : 'hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            Смачне (Білий список)
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('blacklist')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'blacklist'
                ? 'text-stone-900 dark:text-stone-100 underline underline-offset-8 decoration-2 decoration-rose-600 font-semibold'
                : 'hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            Чорний список
          </button>
          <button
            type="button"
            onClick={openSettingsSection}
            title="Налаштування"
            className={`py-1 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'settings'
                ? 'text-stone-900 dark:text-stone-100 underline underline-offset-8 decoration-2 decoration-amber-600 font-semibold'
                : 'hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Налаштування</span>
          </button>
        </nav>

        {/* Zone 3: Install App (if installable) + Person Icon ("Іконка з чоловічком") */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isInstallable && (
            <button
              type="button"
              onClick={install}
              title="Встановити додаток КупиХліба на телефон"
              className="h-10 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Встановити</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            aria-label="Профіль та авторизація"
            title={user ? `Акаунт: ${user.email}` : 'Увійти в акаунт'}
            className={`min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center transition-colors ${
              user
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700'
            }`}
          >
            <UserIcon className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5">
        {activeSection === 'lists' && (
          <div className="space-y-4 sm:space-y-5">
            {/* Starter Data Seed Banner when user signed in with genuinely empty cloud DB */}
            {user && cloudListsLoaded && lists.length === 0 && (
              <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 space-y-3">
                <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  Ваш хмарний акаунт порожній. Створіть власний список або додайте тестовий список («Хліб», «Молоко», «Сир»).
                </p>
                <button
                  type="button"
                  disabled={seedingCloud}
                  onClick={handleSeedStarterData}
                  className="h-11 px-4 sm:px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {seedingCloud
                      ? 'Створення списку...'
                      : 'Створити список «Тестовий»'}
                  </span>
                </button>
              </div>
            )}

            {/* Focused Active List Top Bar: List Dropdown Switcher (Left) + Sync & Three Dots Menu (Right) */}
            <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-3.5 sm:px-6 sm:py-5">
              <div className="flex items-center justify-between gap-2 sm:gap-3">
                {/* Left: Active List Dropdown Switcher & Metadata */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {activeList ? (
                        activeList.isSharedWithFamily ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingList(activeList);
                              setListModalOpen(true);
                            }}
                            title="Переглянути з ким спільний список"
                            className="inline-flex items-center gap-1.5 min-w-0 max-w-full hover:text-stone-800 dark:hover:text-stone-200 transition-colors text-left"
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                LIST_COLORS[activeList.color]?.dotClass ||
                                'bg-amber-600'
                              }`}
                            />
                            <span className="truncate">Спільний список</span>
                            <Info className="w-3 h-3 text-stone-400 dark:text-stone-500 shrink-0" />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                LIST_COLORS[activeList.color]?.dotClass ||
                                'bg-amber-600'
                              }`}
                            />
                            <span className="truncate">Особистий список</span>
                          </span>
                        )
                      ) : (
                        <span>Усі списки покупок разом</span>
                      )}

                      {budgetSummary.pricedCount > 0 && (
                        <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                          · ~
                          {budgetSummary.minTotal === budgetSummary.maxTotal
                            ? `${budgetSummary.minTotal} грн`
                            : `${budgetSummary.minTotal}–${budgetSummary.maxTotal} грн`}
                        </span>
                      )}
                    </div>

                    <div
                      className="relative inline-block max-w-full mt-0.5"
                      ref={headerListMenuRef}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setHeaderListMenuOpen((prev) => !prev)
                        }
                        aria-expanded={headerListMenuOpen}
                        aria-haspopup="listbox"
                        title="Оберіть список покупок"
                        className="inline-flex items-center gap-1.5 max-w-full -mx-2 px-2 py-0.5 rounded-xl hover:bg-stone-100/90 dark:hover:bg-stone-800/80 active:bg-stone-200/70 dark:active:bg-stone-800 transition-colors text-left"
                      >
                        <h1 className="text-lg sm:text-2xl font-bold text-stone-900 dark:text-stone-100 break-words leading-snug">
                          {activeList ? activeList.title : 'Загальний список'}
                        </h1>
                        <ChevronDown
                          className={`w-4 h-4 sm:w-5 sm:h-5 text-stone-500 dark:text-stone-400 shrink-0 transition-transform duration-150 ${
                            headerListMenuOpen
                              ? 'rotate-180 text-amber-600'
                              : ''
                          }`}
                        />
                      </button>

                      {headerListMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Списки покупок"
                          className="absolute left-0 top-full mt-1.5 z-50 w-72 max-w-[calc(100vw-2.5rem)] max-h-80 overflow-y-auto rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 shadow-2xl p-1.5 space-y-0.5"
                        >
                          {lists.map((list) => {
                            const theme =
                              LIST_COLORS[list.color] || LIST_COLORS.amber;
                            const isActive = selectedListId === list.id;
                            const count = items.filter(
                              (i) => i.listId === list.id && !i.completed
                            ).length;
                            return (
                              <button
                                key={list.id}
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                onClick={() => {
                                  setSelectedListId(list.id);
                                  setHeaderListMenuOpen(false);
                                }}
                                className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                                  isActive
                                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-semibold'
                                    : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 font-medium'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dotClass}`}
                                  />
                                  <span className="truncate">{list.title}</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-xs font-mono tabular-nums text-stone-400 dark:text-stone-500">
                                    {count}
                                  </span>
                                  {isActive && (
                                    <Check className="w-4 h-4 text-amber-600 shrink-0" />
                                  )}
                                </span>
                              </button>
                            );
                          })}

                          <div className="my-1 border-t border-stone-100 dark:border-stone-800" />

                          <button
                            type="button"
                            role="option"
                            aria-selected={selectedListId === 'ALL'}
                            onClick={() => {
                              setSelectedListId('ALL');
                              setHeaderListMenuOpen(false);
                            }}
                            className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                              selectedListId === 'ALL'
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-semibold'
                                : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0 flex-1">
                              <Layers className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
                              <span className="truncate">Загальний список</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              <span className="text-xs font-mono tabular-nums text-stone-400 dark:text-stone-500">
                                {items.filter((i) => !i.completed).length}
                              </span>
                              {selectedListId === 'ALL' && (
                                <Check className="w-4 h-4 text-amber-600 shrink-0" />
                              )}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Last Updated Time + Manual Sync Button + Three-Dots (⋮) Overflow Menu */}
                <div className="flex items-center gap-1 shrink-0">
                  {(syncingNow || lastUpdatedLabel) && (
                    <span className="text-[11px] sm:text-xs font-medium text-stone-400 dark:text-stone-500 tabular-nums whitespace-nowrap mr-1">
                      {syncingNow ? 'Оновлення...' : `Оновлено ${lastUpdatedLabel}`}
                    </span>
                  )}

                  {user && (
                    <button
                      type="button"
                      onClick={() => void syncCloudFromServer(true)}
                      disabled={syncingNow}
                      aria-label="Синхронізувати список"
                      title="Оновити список з хмари"
                      className="min-w-[42px] min-h-[42px] rounded-2xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 flex items-center justify-center transition-colors disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${syncingNow ? 'animate-spin text-amber-600' : ''}`}
                      />
                    </button>
                  )}

                  <div className="relative" ref={moreMenuRef}>
                    <button
                      type="button"
                      onClick={() => setMoreMenuOpen((prev) => !prev)}
                      aria-label="Меню списку"
                      title="Дії зі списком"
                      className="min-w-[42px] min-h-[42px] rounded-2xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center justify-center transition-colors"
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>

                    {/* Three-Dots Dropdown Menu in Ukrainian */}
                    {moreMenuOpen && (
                      <div className="absolute right-0 top-12 z-50 w-60 max-w-[calc(100vw-2rem)] bg-white dark:bg-stone-900 rounded-xl shadow-2xl border border-stone-200/90 dark:border-stone-800 py-2 overflow-hidden">
                        {/* 1. Поділитися в месенджері */}
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setShareModalOpen(true);
                          }}
                          className="w-full px-5 py-3.5 text-left text-base font-normal text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                        >
                          Поділитися в месенджері
                        </button>

                        {/* 2. Дублювати */}
                        <button
                          type="button"
                          disabled={!activeList}
                          onClick={handleDuplicateActiveList}
                          className={`w-full px-5 py-3.5 text-left text-base font-normal transition-colors ${
                            activeList
                              ? 'text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                              : 'text-stone-300 dark:text-stone-600 cursor-not-allowed'
                          }`}
                        >
                          Дублювати
                        </button>

                        {/* 3. Перейменувати */}
                        <button
                          type="button"
                          disabled={!activeList}
                          onClick={() => {
                            if (!activeList) return;
                            setMoreMenuOpen(false);
                            setEditingList(activeList);
                            setListModalOpen(true);
                          }}
                          className={`w-full px-5 py-3.5 text-left text-base font-normal transition-colors ${
                            activeList
                              ? 'text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                              : 'text-stone-300 dark:text-stone-600 cursor-not-allowed'
                          }`}
                        >
                          Перейменувати
                        </button>

                        {/* 4. Видалити */}
                        <button
                          type="button"
                          disabled={!activeList}
                          onClick={() => {
                            if (!activeList) return;
                            setMoreMenuOpen(false);
                            setConfirmDeleteList(activeList);
                          }}
                          className={`w-full px-5 py-3.5 text-left text-base font-normal transition-colors ${
                            activeList
                              ? 'text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                              : 'text-stone-300 dark:text-stone-600 cursor-not-allowed'
                          }`}
                        >
                          Видалити
                        </button>

                        {/* 5. Очистити куплені */}
                        <button
                          type="button"
                          disabled={purchasedItemsInView.length === 0}
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setConfirmClearPurchasedOpen(true);
                          }}
                          className={`w-full px-5 py-3.5 text-left text-base font-normal transition-colors ${
                            purchasedItemsInView.length > 0
                              ? 'text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                              : 'text-stone-300 dark:text-stone-600 cursor-not-allowed'
                          }`}
                        >
                          Очистити куплені
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {syncFeedback && (
                <div
                  className={`mt-2.5 px-3 py-2 rounded-xl text-xs font-medium ${
                    syncFeedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60'
                  }`}
                >
                  {syncFeedback.text}
                </div>
              )}
            </div>

            {/* Categorized Shopping Items List */}
            {isCloudMode && !cloudListsLoaded && lists.length === 0 ? (
              <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-10 text-center space-y-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto animate-pulse">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  Завантаження списків...
                </p>
              </div>
            ) : lists.length === 0 ? (
              <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-8 sm:p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Списків покупок поки немає
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                    Створіть свій новий список покупок, щоб додавати туди потрібні товари.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingList(null);
                    setListModalOpen(true);
                  }}
                  className="inline-flex h-11 px-5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Створити новий список</span>
                </button>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Список покупок поки порожній
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                    Натисніть кнопку «+» знизу, щоб швидко додати продукти у список. Фото, орієнтовну ціну та коментарі можна додати будь-коли пізніше!
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {activeVisibleItems.length === 0 &&
                  completedVisibleItems.length > 0 && (
                    <div className="bg-emerald-50/80 dark:bg-emerald-950/30 rounded-3xl border border-emerald-200 dark:border-emerald-800/60 p-5 text-center space-y-1">
                      <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        Усі товари зі списку вже куплено!
                      </p>
                      <p className="text-xs text-emerald-700/80 dark:text-emerald-400/80">
                        Викреслені позиції зібрані нижче у розділі «Куплено».
                      </p>
                    </div>
                  )}

                {renderCategories.map((categoryMeta) => {
                  const groupItems = activeVisibleItems.filter(
                    (i) => i.category === categoryMeta.key
                  );
                  if (groupItems.length === 0) return null;

                  return (
                    <div
                      key={categoryMeta.key}
                      className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 overflow-hidden"
                    >
                      {/* Category Group Header highlighted in its own distinct color */}
                      <div
                        className={`px-3.5 sm:px-5 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${categoryMeta.headerBgClass}`}
                      >
                        <h3
                          className={`text-xs font-bold tracking-wide truncate ${categoryMeta.headerTextClass}`}
                        >
                          {categoryMeta.label}
                        </h3>
                        <span
                          className={`text-[11px] sm:text-xs font-mono tabular-nums opacity-80 shrink-0 ${categoryMeta.headerTextClass}`}
                        >
                          {groupItems.length}
                        </span>
                      </div>

                      {/* Group Items Rows: Minimalist per user request (ONLY Name & Quantity, plus uniform small square "і" button with 44x44px tap area) */}
                      <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                        {groupItems.map((item) => {
                          const infoStatus = hasItemAdditionalInfo(
                            item,
                            catalog
                          );
                          const parentList =
                            selectedListId === 'ALL'
                              ? lists.find((l) => l.id === item.listId)
                              : null;
                          const parentColor = parentList
                            ? LIST_COLORS[parentList.color]?.dotClass
                            : null;

                          return (
                            <div
                              key={item.id}
                              className="min-h-[54px] px-3 sm:px-5 py-2 flex items-center justify-between gap-1.5 sm:gap-3 transition-colors hover:bg-stone-50/80 dark:hover:bg-stone-800/30"
                            >
                              {/* Left: Checkbox + Name + Quantity (if present) */}
                              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleItemCompleted(item)
                                  }
                                  aria-label="Позначити як куплене"
                                  className="min-w-[42px] min-h-[42px] -ml-1.5 flex items-center justify-center shrink-0"
                                >
                                  <span className="w-6 h-6 rounded-lg border-2 border-stone-300 dark:border-stone-600 hover:border-amber-600 flex items-center justify-center transition-all" />
                                </button>

                                <div className="min-w-0 flex-1 flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                                  <span
                                    onClick={() =>
                                      handleToggleItemCompleted(item)
                                    }
                                    className="text-sm sm:text-base font-medium cursor-pointer select-none break-words text-stone-900 dark:text-stone-100"
                                  >
                                    {item.name}
                                  </span>

                                  {item.quantity && (
                                    <span className="text-xs sm:text-sm font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
                                      {item.quantity}
                                    </span>
                                  )}

                                  {parentList && (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 dark:text-stone-500 max-w-full truncate">
                                      <span aria-hidden="true">·</span>
                                      {parentColor && (
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${parentColor}`}
                                        />
                                      )}
                                      <span className="truncate">
                                        {parentList.title}
                                      </span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Right: Uniform small square "i" button with full 44x44px active tap zone + Edit button */}
                              <div className="flex items-center gap-0.5 shrink-0">
                                {infoStatus.hasInfo && (
                                  <button
                                    type="button"
                                    onClick={() => setInfoModalItem(item)}
                                    title="Відкрити повну інформацію, фото та підказки з Білого/Чорного списку"
                                    className="min-w-[42px] min-h-[42px] flex items-center justify-center group"
                                  >
                                    <span className="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 group-hover:bg-amber-200 dark:group-hover:bg-amber-900 flex items-center justify-center italic font-serif text-xs font-bold leading-none transition-colors">
                                      і
                                    </span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setEditModalItem(item)}
                                  aria-label="Додати або змінити деталі товару"
                                  title="Додати кількість, фото, ціну чи коментар"
                                  className="min-w-[40px] min-h-[42px] rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Collapsible Purchased / Crossed-out Items Section at Bottom with Gray Background */}
                {completedVisibleItems.length > 0 && (
                  <div className="bg-stone-200/75 dark:bg-stone-800/90 rounded-3xl border border-stone-300/80 dark:border-stone-700 overflow-hidden">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setCompletedExpanded((prev) => !prev)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setCompletedExpanded((prev) => !prev);
                        }
                      }}
                      aria-expanded={completedExpanded}
                      className="px-3.5 sm:px-5 py-3 bg-stone-200 dark:bg-stone-800 border-b border-stone-300/80 dark:border-stone-700 flex items-center justify-between gap-2 cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <h3 className="text-xs font-bold tracking-wide text-stone-700 dark:text-stone-200 truncate">
                          Куплено
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-stone-300/90 dark:bg-stone-700 text-[11px] font-mono font-bold tabular-nums text-stone-700 dark:text-stone-200 shrink-0">
                          {completedVisibleItems.length}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmClearPurchasedOpen(true);
                          }}
                          title="Очистити куплені"
                          className="h-8 px-2.5 rounded-xl text-[11px] font-semibold text-stone-600 dark:text-stone-300 hover:text-rose-600 hover:bg-rose-100/80 dark:hover:bg-rose-950/50 flex items-center gap-1 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Очистити</span>
                        </button>
                        <span className="w-7 h-7 rounded-xl flex items-center justify-center text-stone-600 dark:text-stone-300">
                          {completedExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </div>
                    </div>

                    {completedExpanded && (
                      <div className="divide-y divide-stone-300/70 dark:divide-stone-700/70">
                        {completedVisibleItems.map((item) => {
                          const infoStatus = hasItemAdditionalInfo(
                            item,
                            catalog
                          );
                          const parentList =
                            selectedListId === 'ALL'
                              ? lists.find((l) => l.id === item.listId)
                              : null;
                          const parentColor = parentList
                            ? LIST_COLORS[parentList.color]?.dotClass
                            : null;

                          return (
                            <div
                              key={item.id}
                              className="min-h-[52px] px-3 sm:px-5 py-2 flex items-center justify-between gap-1.5 sm:gap-3 bg-stone-200/60 dark:bg-stone-800/75 hover:bg-stone-200/95 dark:hover:bg-stone-800 transition-colors"
                            >
                              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleItemCompleted(item)
                                  }
                                  aria-label="Позначити як некуплене"
                                  className="min-w-[42px] min-h-[42px] -ml-1.5 flex items-center justify-center shrink-0"
                                >
                                  <span className="w-6 h-6 rounded-lg border-2 bg-emerald-600 border-emerald-600 text-white flex items-center justify-center transition-all">
                                    <Check className="w-4 h-4 stroke-[2.5]" />
                                  </span>
                                </button>

                                <div className="min-w-0 flex-1 flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                                  <span
                                    onClick={() =>
                                      handleToggleItemCompleted(item)
                                    }
                                    className="text-sm sm:text-base font-medium cursor-pointer select-none break-words line-through text-stone-500 dark:text-stone-400"
                                  >
                                    {item.name}
                                  </span>

                                  {item.quantity && (
                                    <span className="text-xs sm:text-sm font-mono tabular-nums line-through text-stone-500/80 dark:text-stone-400/80">
                                      {item.quantity}
                                    </span>
                                  )}

                                  {parentList && (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400 max-w-full truncate">
                                      <span aria-hidden="true">·</span>
                                      {parentColor && (
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${parentColor}`}
                                        />
                                      )}
                                      <span className="truncate">
                                        {parentList.title}
                                      </span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
                                {infoStatus.hasInfo && (
                                  <button
                                    type="button"
                                    onClick={() => setInfoModalItem(item)}
                                    title="Відкрити повну інформацію, фото та підказки з Білого/Чорного списку"
                                    className="min-w-[42px] min-h-[42px] flex items-center justify-center group"
                                  >
                                    <span className="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 group-hover:bg-amber-200 dark:group-hover:bg-amber-900 flex items-center justify-center italic font-serif text-xs font-bold leading-none transition-colors">
                                      і
                                    </span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setEditModalItem(item)}
                                  aria-label="Додати або змінити деталі товару"
                                  title="Додати кількість, фото, ціну чи коментар"
                                  className="min-w-[40px] min-h-[42px] rounded-xl text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 hover:bg-stone-300/60 dark:hover:bg-stone-700 flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Fixed Floating '+' Action Button rendered via Portal (aligned left / center / right via Settings) */}
            {typeof document !== 'undefined' &&
              createPortal(
                <button
                  type="button"
                  onClick={() => {
                    if (lists.length === 0) {
                      setEditingList(null);
                      setListModalOpen(true);
                      return;
                    }
                    setSelectedCategory('food');
                    setAddProductOpen(true);
                  }}
                  aria-label={
                    lists.length === 0
                      ? 'Створити новий список'
                      : 'Додати новий продукт'
                  }
                  title={
                    lists.length === 0
                      ? 'Створити новий список'
                      : 'Додати новий продукт'
                  }
                  className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-8 z-40 w-14 h-14 rounded-full bg-amber-600 hover:bg-amber-700 active:scale-95 text-white shadow-xl shadow-amber-600/35 ring-2 ring-white/85 dark:ring-stone-900/85 flex items-center justify-center transition-all select-none cursor-pointer ${
                    fabPosition === 'left'
                      ? 'left-5'
                      : fabPosition === 'center'
                        ? 'left-1/2 -translate-x-1/2'
                        : 'right-5'
                  }`}
                >
                  <Plus className="w-7 h-7 stroke-[2.75]" />
                </button>,
                document.body
              )}
          </div>
        )}

        {activeSection === 'whitelist' && (
          <CatalogSection
            listType="whitelist"
            catalog={catalog}
            categories={categories}
            currentUserId={user?.uid}
            onAddCatalogProduct={handleAddCatalogProduct}
            onUpdateCatalogProduct={handleUpdateCatalogProduct}
            onDeleteCatalogProduct={handleDeleteCatalogProduct}
            onQuickAddToShoppingList={async (keyword, category) => {
              const targetId =
                selectedListId === 'ALL' ? lists[0]?.id : selectedListId;
              const targetList = lists.find((l) => l.id === targetId);
              if (!targetList) return;

              if (!user) {
                setDemoItems((prev) => [
                  {
                    id: makeId('demo_item'),
                    listId: targetList.id,
                    ownerId: 'demo_user',
                    memberIds: ['demo_user'],
                    name: keyword,
                    quantity: '',
                    category,
                    completed: false,
                    comment: '',
                    photoUrl: '',
                    priceMode: 'none',
                    priceExact: 0,
                    priceMin: 0,
                    priceMax: 0,
                  },
                  ...prev,
                ]);
                return;
              }

              const newId = makeId('item');
              const now = Date.now();
              const optimisticItem: ShoppingItem = {
                id: newId,
                listId: targetList.id,
                ownerId: user.uid,
                memberIds: targetList.memberIds.slice(0, 10),
                name: keyword,
                quantity: '',
                category,
                completed: false,
                comment: '',
                photoUrl: '',
                priceMode: 'none',
                priceExact: 0,
                priceMin: 0,
                priceMax: 0,
                updatedAt: now,
              };
              setCloudItems((prev) => [optimisticItem, ...prev]);
              setSubItemsByList((prev) => ({
                ...prev,
                [targetList.id]: [
                  optimisticItem,
                  ...(prev[targetList.id] || []),
                ],
              }));
              setLastSyncedAt(now);
              void (async () => {
                try {
                  await setDoc(doc(db, 'lists', targetList.id, 'items', newId), {
                    listId: targetList.id,
                    ownerId: user.uid,
                    memberIds: targetList.memberIds.slice(0, 10),
                    name: keyword,
                    quantity: '',
                    category,
                    completed: false,
                    comment: '',
                    photoUrl: '',
                    priceMode: 'none',
                    priceExact: 0,
                    priceMin: 0,
                    priceMax: 0,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  reportBackgroundWriteError(
                    err,
                    OperationType.CREATE,
                    `lists/${targetList.id}/items/${newId}`
                  );
                }
              })();
            }}
          />
        )}

        {activeSection === 'blacklist' && (
          <CatalogSection
            listType="blacklist"
            catalog={catalog}
            categories={categories}
            currentUserId={user?.uid}
            onAddCatalogProduct={handleAddCatalogProduct}
            onUpdateCatalogProduct={handleUpdateCatalogProduct}
            onDeleteCatalogProduct={handleDeleteCatalogProduct}
            onQuickAddToShoppingList={async () => {}}
          />
        )}

        {activeSection === 'settings' && (
          <FamilySection
            lists={lists}
            categories={categories}
            familyContacts={familyContacts}
            currentUserId={user?.uid}
            onUpdateCategories={handleUpdateCategories}
            onJoinListByCode={handleJoinListByCode}
            onOpenListSettings={(list) => {
              setEditingList(list);
              setListModalOpen(true);
            }}
            onRenameContact={handleRenameFamilyContact}
            onDeleteContact={handleDeleteFamilyContact}
            widgetSettings={widgetSettings}
            onUpdateWidgetSettings={handleUpdateWidgetSettings}
            fabPosition={fabPosition}
            onUpdateFabPosition={handleUpdateFabPosition}
            resetSignal={settingsResetTick}
            initialSubSection={initialSettingsSubSection}
            openWidgetSignal={widgetSettingsOpenTick}
            onClearInitialSubSection={clearInitialSettingsSubSection}
          />
        )}
      </main>

      {/* AUTHORIZATION & ACCOUNT MODAL (Opened by Person Icon in Top-Right) */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            ref={authModalSheetRef}
            className="w-full max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 p-6 space-y-5 shadow-2xl overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto -mt-2 mb-1 sm:hidden" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                    {user ? 'Ваш профіль' : 'Авторизація'}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {user
                      ? 'Хмарна синхронізація увімкнена'
                      : 'Оберіть спосіб входу в додаток'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Закрити"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {user ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80 space-y-1">
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {user.displayName || 'Користувач КупиХліба'}
                  </p>
                  <p className="text-xs font-mono text-stone-500 dark:text-stone-400">
                    {user.email}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    setLastSignedInUid(null);
                    setCloudLists([]);
                    setCloudItems([]);
                    setCloudCatalog([]);
                    setCloudListsLoaded(false);
                    setCloudItemsLoaded(false);
                    setCloudCatalogLoaded(false);
                    setSubItemsByList({});
                    setLegacyItems([]);
                    setLegacyItemsLoaded(false);
                    setLoadedSubListIds({});
                    migratedLegacyIdsRef.current.clear();
                    syncedLegacyMembersRef.current = {};
                    syncedCatalogMembersRef.current = {};
                    setSelectedListId(
                      demoLists[0]?.id || initialLocalState.selectedListId
                    );
                    await signOut(auth);
                    if (Capacitor.isNativePlatform()) {
                      NativeGoogleAuth.signOut().catch(() => {});
                    }
                    setAuthModalOpen(false);
                  }}
                  className="w-full h-12 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Розлогінитись (Вийти з акаунту)</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  Увійдіть в акаунт, щоб синхронізувати списки покупок у реальному часі та ділитися доступом із сім’єю:
                </p>

                {authError && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 space-y-2">
                    <div className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                      <span>{authError}</span>
                    </div>

                    {androidCertHint && (androidCertHint.sha1 || androidCertHint.sha256) && (
                      <div className="pt-1.5 border-t border-rose-200/70 dark:border-rose-800/60 space-y-1.5">
                        <p className="text-[11px] font-mono text-rose-900 dark:text-rose-200 break-all">
                          {androidCertHint.packageName ? `Package: ${androidCertHint.packageName}\n` : ''}
                          {androidCertHint.sha1 ? `SHA-1: ${androidCertHint.sha1}` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={async () => {
                            const txt = [
                              androidCertHint.packageName
                                ? `Package: ${androidCertHint.packageName}`
                                : '',
                              androidCertHint.sha1
                                ? `SHA-1: ${androidCertHint.sha1}`
                                : '',
                              androidCertHint.sha256
                                ? `SHA-256: ${androidCertHint.sha256}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join('\n');
                            try {
                              await navigator.clipboard.writeText(txt);
                              setCopiedCert(true);
                              setTimeout(() => setCopiedCert(false), 2500);
                            } catch {
                              // Ignore clipboard errors
                            }
                          }}
                          className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>
                            {copiedCert
                              ? 'Скопійовано!'
                              : 'Скопіювати SHA-1 і SHA-256'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleSignIn}
                  className="w-full h-12 rounded-2xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 disabled:opacity-60 transition-opacity"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>
                    {signingIn ? 'Виконується вхід...' : 'Увійти через Google'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthModalOpen(false);
                  }}
                  className="w-full h-11 rounded-2xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  Продовжити локально без авторизації
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BURGER MENU DRAWER: Switch Shopping Lists, Select "Загальний список", or Create New List */}
      {burgerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-start overscroll-contain"
          onClick={() => setBurgerOpen(false)}
        >
          <div
            className="w-80 max-w-[86vw] h-full bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 flex flex-col justify-between shadow-2xl overflow-hidden overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/app-icon.png"
                  alt="КупиХліба"
                  className="w-9 h-9 rounded-xl bg-white p-0.5 border border-stone-200 dark:border-stone-700 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 truncate">
                    Мої списки покупок
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    Оберіть або створіть список
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBurgerOpen(false)}
                aria-label="Закрити меню"
                className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Lists & Sections */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-4 sm:space-y-5">
              {/* Create New List Button */}
              <button
                type="button"
                onClick={() => {
                  setBurgerOpen(false);
                  setEditingList(null);
                  setListModalOpen(true);
                }}
                className="w-full h-11 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Створити новий список</span>
              </button>

              <div className="space-y-2">
                {/* "Загальний список" */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedListId('ALL');
                    setActiveSection('lists');
                    setBurgerOpen(false);
                  }}
                  className={`w-full min-h-[52px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                    selectedListId === 'ALL' && activeSection === 'lists'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900 dark:border-stone-100 shadow-xs'
                      : 'bg-stone-50 dark:bg-stone-800/60 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Layers className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">
                        Загальний список
                      </p>
                      <p
                        className={`text-[11px] truncate ${
                          selectedListId === 'ALL' && activeSection === 'lists'
                            ? 'text-stone-300 dark:text-stone-600'
                            : 'text-stone-500'
                        }`}
                      >
                        Усього списків: {lists.length}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums shrink-0">
                    {items.filter((i) => !i.completed).length}
                  </span>
                </button>

                {/* Individual Colored Lists */}
                {lists.map((list) => {
                  const theme = LIST_COLORS[list.color] || LIST_COLORS.amber;
                  const isSelected =
                    selectedListId === list.id && activeSection === 'lists';
                  const unboughtCount = items.filter(
                    (i) => i.listId === list.id && !i.completed
                  ).length;

                  return (
                    <div
                      key={list.id}
                      className={`min-h-[52px] rounded-2xl border flex items-center justify-between transition-all ${
                        isSelected
                          ? `${theme.softBgClass} ${theme.borderClass} ring-2 ring-amber-500/30`
                          : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedListId(list.id);
                          setActiveSection('lists');
                          setBurgerOpen(false);
                        }}
                        className="flex-1 min-h-[52px] px-4 py-2.5 text-left flex items-center justify-between gap-3 min-w-0"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-3.5 h-3.5 rounded-full shrink-0 ${theme.dotClass}`}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                              {list.title}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                              {list.isSharedWithFamily
                                ? 'Спільний список'
                                : 'Особистий список'}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold tabular-nums text-stone-700 dark:text-stone-300 shrink-0">
                          {unboughtCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBurgerOpen(false);
                          setEditingList(list);
                          setListModalOpen(true);
                        }}
                        aria-label="Налаштування списку"
                        className="min-w-[40px] min-h-[44px] pr-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 flex items-center justify-center"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-3.5 sm:p-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 flex items-center justify-between text-xs text-stone-500">
              <button
                type="button"
                onClick={() => {
                  setBurgerOpen(false);
                  setAuthModalOpen(true);
                }}
                className="w-full h-10 px-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 font-semibold text-xs flex items-center justify-center gap-2"
              >
                <UserIcon className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="truncate">
                  {user ? `Акаунт: ${user.email}` : 'Увійти / Авторизуватися'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW PRODUCT MODAL (Hidden behind '+' button)
          Per user instruction:
          - Left: Назва продукту
          - Right: Кількість
          - Bottom: Категорія (default "Продукти") selected from a dropdown list, including "Інше" */}
      {addProductOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
          onClick={() => setAddProductOpen(false)}
        >
          <div
            ref={addProductSheetRef}
            className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-4 shadow-2xl overflow-hidden overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto -mt-1 mb-1 sm:hidden" />

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 truncate">
                  Додати продукт у список
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                  {activeList ? activeList.title : 'Загальний список'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddProductOpen(false)}
                aria-label="Закрити"
                className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuickAddItem} className="space-y-3.5">
              {/* Top Row: Left = Product Name, Right = Quantity */}
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7 sm:col-span-8 min-w-0">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Назва продукту *
                  </label>
                  <input
                    ref={quickNameInputRef}
                    type="text"
                    autoFocus
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    placeholder="Масло, Хліб..."
                    className="w-full min-w-0 h-11 sm:h-12 px-3 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="col-span-5 sm:col-span-4 min-w-0">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Кількість
                  </label>
                  <input
                    type="text"
                    value={quickQuantity}
                    onChange={(e) => setQuickQuantity(e.target.value)}
                    onFocus={(e) => {
                      if (Date.now() - addModalOpenedAtRef.current < 350) {
                        e.preventDefault();
                        quickNameInputRef.current?.focus();
                      }
                    }}
                    placeholder="2 шт, 500 г"
                    className="w-full min-w-0 h-11 sm:h-12 px-3 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Bottom Row: Category Dropdown (default "Продукти", includes "Інше" & custom categories) + Add Button */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Категорія товару
                </label>
                <div className="flex items-center gap-2">
                  <RoundedSelectField
                    value={selectedCategory}
                    onChange={(val) => setSelectedCategory(val)}
                    modalTitle="Категорія товару"
                    options={categories.map((cat) => ({
                      value: cat.key,
                      label: cat.label,
                      dotClass: getCategoryDotClass(cat),
                    }))}
                    triggerClassName="flex-1 min-w-0 h-11 sm:h-12 px-3 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />

                  <button
                    type="submit"
                    disabled={!quickName.trim() || lists.length === 0}
                    className="h-11 sm:h-12 px-4 sm:px-6 rounded-2xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Додати</span>
                  </button>
                </div>
              </div>

              {justAddedToast && (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  ✓ {justAddedToast} (можна вводити наступний або закрити вікно)
                </p>
              )}

              {/* Target list picker when on Загальний список */}
              {selectedListId === 'ALL' && lists.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                    У який список додати:
                  </span>
                  <RoundedSelectField
                    value={targetListForAllView}
                    onChange={(val) => setTargetListForAllView(val)}
                    modalTitle="У який список додати"
                    options={lists.map((l) => ({
                      value: l.id,
                      label: l.title,
                      dotClass: LIST_COLORS[l.color]?.dotClass,
                    }))}
                    triggerClassName="min-w-[160px] max-w-full h-10 px-3 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200"
                  />
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Fixed Bottom Tab Bar for Mobile Android Navigation (Gear icon instead of Сім'я) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 grid grid-cols-4 items-center">
        <button
          type="button"
          onClick={() => setActiveSection('lists')}
          className={`h-full flex flex-col items-center justify-center transition-colors ${
            activeSection === 'lists'
              ? 'text-amber-600 dark:text-amber-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          <ShoppingBag className="w-5 h-5" />
          <span className="text-[11px] mt-1 whitespace-nowrap">Список</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('whitelist')}
          className={`h-full flex flex-col items-center justify-center transition-colors ${
            activeSection === 'whitelist'
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          <ThumbsUp className="w-5 h-5" />
          <span className="text-[11px] mt-1 whitespace-nowrap">Смачне</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('blacklist')}
          className={`h-full flex flex-col items-center justify-center transition-colors ${
            activeSection === 'blacklist'
              ? 'text-rose-600 dark:text-rose-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          <Ban className="w-5 h-5" />
          <span className="text-[11px] mt-1 whitespace-nowrap">Не брати</span>
        </button>

        <button
          type="button"
          onClick={openSettingsSection}
          aria-label="Налаштування"
          className={`h-full flex flex-col items-center justify-center transition-colors ${
            activeSection === 'settings'
              ? 'text-amber-600 dark:text-amber-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="text-[11px] mt-1 whitespace-nowrap">
            Налаштування
          </span>
        </button>
      </nav>

      {/* Full Information Modal ("і") */}
      <ItemInfoModal
        item={infoModalItem}
        listTitle={
          infoModalItem
            ? lists.find((l) => l.id === infoModalItem.listId)?.title
            : undefined
        }
        catalog={catalog}
        categories={renderCategories}
        onClose={() => setInfoModalItem(null)}
        onEditItem={(it) => setEditModalItem(it)}
      />

      {/* Edit Item Details Modal */}
      <EditItemModal
        item={editModalItem}
        categories={categories}
        onClose={() => setEditModalItem(null)}
        onSave={handleUpdateItemDetails}
        onDelete={handleDeleteItem}
      />

      {/* Share in Messenger Modal (Full List OR Select with Checkboxes) */}
      <ShareModal
        isOpen={shareModalOpen}
        listTitle={activeList ? activeList.title : 'Загальний список'}
        items={visibleItems}
        catalog={catalog}
        categories={renderCategories}
        onClose={() => setShareModalOpen(false)}
      />

      {/* Create / Edit Shopping List Modal */}
      <ListSettingsModal
        isOpen={listModalOpen}
        editingList={editingList}
        familyContacts={familyContacts}
        currentUserId={user?.uid}
        onClose={() => {
          setListModalOpen(false);
          setEditingList(null);
        }}
        onSave={handleSaveListSettings}
        onDelete={handleDeleteList}
      />

      {/* Confirm Clear Purchased Items Modal */}
      {confirmClearPurchasedOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={() => setConfirmClearPurchasedOpen(false)}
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
                  Очистити куплені?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmClearPurchasedOpen(false)}
                aria-label="Закрити"
                className="min-w-[38px] min-h-[38px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              Ви впевнені, що хочете видалити всі викреслені товари (
              {completedVisibleItems.length} шт.)? Цю дію неможливо скасувати.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmClearPurchasedOpen(false)}
                className="h-11 rounded-2xl border border-stone-300 dark:border-stone-700 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearPurchasedOpen(false);
                  void handleClearPurchased();
                }}
                className="h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Так, очистити
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Shopping List Modal */}
      {confirmDeleteList && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={() => setConfirmDeleteList(null)}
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
                  Видалити список?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteList(null)}
                aria-label="Закрити"
                className="min-w-[38px] min-h-[38px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              Ви впевнені, що хочете видалити список{' '}
              <span className="font-bold text-stone-900 dark:text-stone-100">
                «{confirmDeleteList.title}»
              </span>{' '}
              та всі товари в ньому? Цю дію неможливо скасувати.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteList(null)}
                className="h-11 rounded-2xl border border-stone-300 dark:border-stone-700 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => {
                  const listId = confirmDeleteList.id;
                  setConfirmDeleteList(null);
                  void handleDeleteList(listId);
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
}
