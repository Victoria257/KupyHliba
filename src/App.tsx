import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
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
} from 'lucide-react';
import {
  db,
  auth,
  googleProvider,
  OperationType,
  handleFirestoreError,
} from './firebase';
import {
  ShoppingList,
  ShoppingItem,
  CatalogProduct,
  CategoryKey,
  CategoryMeta,
  ListColorKey,
  PriceMode,
  LIST_COLORS,
  loadStoredCategories,
  saveStoredCategories,
  hasItemAdditionalInfo,
} from './types';
import { ItemInfoModal } from './components/ItemInfoModal';
import { EditItemModal } from './components/EditItemModal';
import { ShareModal } from './components/ShareModal';
import { ListSettingsModal } from './components/ListSettingsModal';
import { CatalogSection } from './components/CatalogSection';
import { FamilySection } from './components/FamilySection';
import { usePWAInstall } from './hooks/usePWAInstall';

type ActiveSection = 'lists' | 'whitelist' | 'blacklist' | 'settings';

const INITIAL_DEMO_LISTS: ShoppingList[] = [
  {
    id: 'demo_list_atb',
    title: 'Сільпо / Продукти додому',
    color: 'amber',
    ownerId: 'demo_user',
    ownerName: 'Олена',
    isSharedWithFamily: true,
    familyTags: ['Чоловік', 'Вся сім’я'],
    memberIds: ['demo_user'],
  },
  {
    id: 'demo_list_home',
    title: 'Побутова хімія та Дім',
    color: 'emerald',
    ownerId: 'demo_user',
    ownerName: 'Олена',
    isSharedWithFamily: true,
    familyTags: ['Чоловік'],
    memberIds: ['demo_user'],
  },
  {
    id: 'demo_list_personal',
    title: 'Одяг та особисте',
    color: 'rose',
    ownerId: 'demo_user',
    ownerName: 'Олена',
    isSharedWithFamily: false,
    familyTags: [],
    memberIds: ['demo_user'],
  },
];

const INITIAL_DEMO_CATALOG: CatalogProduct[] = [
  {
    id: 'cat_good_butter',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    listType: 'whitelist',
    productKeyword: 'Масло',
    brandTitle: 'Масло Українське Вершкове 82.5% (золота пачка)',
    category: 'food',
    note: 'Найсмачніше справжнє вершкове масло без рослинних домішок. Брати тільки 82.5% у золотій обгортці!',
    photoUrl: '/src/assets/images/butter_good_ferma_1796626312718.jpg',
    priceText: '95–110 грн',
  },
  {
    id: 'cat_bad_butter',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    listType: 'blacklist',
    productKeyword: 'Масло',
    brandTitle: 'Спред Рослинний 60% у блідо-жовтій пачці',
    category: 'food',
    note: 'НЕ БРАТИ! Це дешевий рослинний маргарин, гірчить і кришиться. Лежить поруч із маслом на полиці.',
    photoUrl: '/src/assets/images/butter_bad_spread_1796626307492.jpg',
    priceText: '48 грн',
  },
  {
    id: 'cat_good_bread',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    listType: 'whitelist',
    productKeyword: 'Хліб',
    brandTitle: 'Гречаний хліб на живій заквасці з пекарні',
    category: 'food',
    note: 'Хрустка скоринка, довго не черствіє, дуже смачний до сніданку.',
    photoUrl: '/src/assets/images/bread_sourdough_loaf_1796626314779.jpg',
    priceText: '45–55 грн',
  },
  {
    id: 'cat_good_cheese',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    listType: 'whitelist',
    productKeyword: 'Сир',
    brandTitle: 'Сир Гауда витриманий 12 місяців',
    category: 'food',
    note: 'Насичений карамельний посмак з кристаликами, наш улюблений.',
    photoUrl: '/src/assets/images/cheese_aged_gouda_1796626313098.jpg',
    priceText: '140–170 грн',
  },
  {
    id: 'cat_good_oil',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    listType: 'whitelist',
    productKeyword: 'Олія',
    brandTitle: 'Оливкова олія Extra Virgin темна пляшка',
    category: 'food',
    note: 'Перший холодний віджим для салатів, не гірчить.',
    photoUrl: '/src/assets/images/olive_oil_bottle_1796626315751.jpg',
    priceText: '280–340 грн',
  },
];

const INITIAL_DEMO_ITEMS: ShoppingItem[] = [
  {
    id: 'demo_item_1',
    listId: 'demo_list_atb',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Масло вершкове',
    quantity: '2 пачки',
    category: 'food',
    completed: false,
    comment:
      'Подивись під кнопкою «і» — там фото яке саме масло брати і яке НЕ брати!',
    photoUrl: '',
    priceMode: 'range',
    priceExact: 0,
    priceMin: 90,
    priceMax: 115,
  },
  {
    id: 'demo_item_2',
    listId: 'demo_list_atb',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Хліб на заквасці',
    quantity: '1 буханець',
    category: 'food',
    completed: false,
    comment: 'Щоб був теплий, попроси нарізати',
    photoUrl: '/src/assets/images/bread_sourdough_loaf_1796626314779.jpg',
    priceMode: 'exact',
    priceExact: 50,
    priceMin: 0,
    priceMax: 0,
  },
  {
    id: 'demo_item_3',
    listId: 'demo_list_atb',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Молоко 2.5%',
    quantity: '2 л',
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
    id: 'demo_item_4',
    listId: 'demo_list_atb',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Сир твердий',
    quantity: '300 г',
    category: 'food',
    completed: false,
    comment: '',
    photoUrl: '',
    priceMode: 'range',
    priceExact: 0,
    priceMin: 140,
    priceMax: 170,
  },
  {
    id: 'demo_item_5',
    listId: 'demo_list_atb',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Яйця курячі С0',
    quantity: '10 шт',
    category: 'food',
    completed: true,
    comment: '',
    photoUrl: '',
    priceMode: 'none',
    priceExact: 0,
    priceMin: 0,
    priceMax: 0,
  },
  {
    id: 'demo_item_6',
    listId: 'demo_list_home',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Капсули для прання без фосфатів',
    quantity: '1 упаковка',
    category: 'chemistry',
    completed: false,
    comment: 'Гіпоалергенні, без різкого запаху',
    photoUrl: '',
    priceMode: 'range',
    priceExact: 0,
    priceMin: 260,
    priceMax: 320,
  },
  {
    id: 'demo_item_7',
    listId: 'demo_list_home',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Паперові рушники',
    quantity: '2 рулони',
    category: 'chemistry',
    completed: false,
    comment: '',
    photoUrl: '',
    priceMode: 'none',
    priceExact: 0,
    priceMin: 0,
    priceMax: 0,
  },
  {
    id: 'demo_item_8',
    listId: 'demo_list_personal',
    ownerId: 'demo_user',
    memberIds: ['demo_user'],
    name: 'Шкарпетки бавовняні високі',
    quantity: '3 пари',
    category: 'clothes',
    completed: false,
    comment: 'Розмір 39–41, темні або бежеві',
    photoUrl: '',
    priceMode: 'exact',
    priceExact: 180,
    priceMin: 0,
    priceMax: 0,
  },
];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const { isInstallable, install } = usePWAInstall();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Active Navigation Tab
  const [activeSection, setActiveSection] = useState<ActiveSection>('lists');

  // Dynamic Categories state (editable in Settings / Gear tab)
  const [categories, setCategories] = useState<CategoryMeta[]>(() =>
    loadStoredCategories()
  );

  const handleUpdateCategories = (nextCategories: CategoryMeta[]) => {
    setCategories(nextCategories);
    saveStoredCategories(nextCategories);
  };

  // Selected Shopping List ID ('ALL' = Загальний список)
  const [selectedListId, setSelectedListId] = useState<string>(
    INITIAL_DEMO_LISTS[0].id
  );

  // Burger menu & Three-dots menu & Add product (+) modal & Account (person icon) modal state
  const [burgerOpen, setBurgerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  // Data state (Firestore when signed in, local demo state when signed out)
  const [cloudLists, setCloudLists] = useState<ShoppingList[]>([]);
  const [cloudItems, setCloudItems] = useState<ShoppingItem[]>([]);
  const [cloudCatalog, setCloudCatalog] = useState<CatalogProduct[]>([]);

  const [demoLists, setDemoLists] =
    useState<ShoppingList[]>(INITIAL_DEMO_LISTS);
  const [demoItems, setDemoItems] =
    useState<ShoppingItem[]>(INITIAL_DEMO_ITEMS);
  const [demoCatalog, setDemoCatalog] =
    useState<CatalogProduct[]>(INITIAL_DEMO_CATALOG);

  // Quick-add product state (hidden behind '+'): defaults to 'food' ("Продукти")
  const [quickName, setQuickName] = useState('');
  const [quickQuantity, setQuickQuantity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('food');
  const [targetListForAllView, setTargetListForAllView] = useState<string>('');
  const [justAddedToast, setJustAddedToast] = useState<string | null>(null);

  // Modals state
  const [infoModalItem, setInfoModalItem] = useState<ShoppingItem | null>(null);
  const [editModalItem, setEditModalItem] = useState<ShoppingItem | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [listModalOpen, setListModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<ShoppingList | null>(null);
  const [seedingCloud, setSeedingCloud] = useState(false);

  // Close 3-dots menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [moreMenuOpen]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Firestore real-time listeners when authenticated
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
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lists')
    );

    const itemsQuery = query(
      collection(db, 'items'),
      where('memberIds', 'array-contains', uid),
      limit(200)
    );
    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        const loaded: ShoppingItem[] = snap.docs.map((d) => {
          const data = d.data();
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
          };
        });
        setCloudItems(loaded);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'items')
    );

    const catalogQuery = query(
      collection(db, 'catalog'),
      where('memberIds', 'array-contains', uid),
      limit(100)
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
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'catalog')
    );

    return () => {
      unsubLists();
      unsubItems();
      unsubCatalog();
    };
  }, [authReady, uid]);

  const lists = user ? cloudLists : demoLists;
  const items = user ? cloudItems : demoItems;
  const catalog = user ? cloudCatalog : demoCatalog;

  // Keep selectedListId valid
  useEffect(() => {
    if (
      selectedListId !== 'ALL' &&
      lists.length > 0 &&
      !lists.some((l) => l.id === selectedListId)
    ) {
      setSelectedListId(lists[0].id);
    }
    if (lists.length > 0 && !lists.some((l) => l.id === targetListForAllView)) {
      setTargetListForAllView(lists[0].id);
    }
  }, [lists, selectedListId, targetListForAllView]);

  const activeList = useMemo(
    () => lists.find((l) => l.id === selectedListId) || null,
    [lists, selectedListId]
  );

  const visibleItems = useMemo(() => {
    if (selectedListId === 'ALL') return items;
    return items.filter((i) => i.listId === selectedListId);
  }, [items, selectedListId]);

  const purchasedItemsInView = useMemo(
    () => visibleItems.filter((i) => i.completed),
    [visibleItems]
  );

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

  // Handlers
  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
    } catch (err) {
      console.error('Sign-in error:', err);
    }
  };

  const handleSeedStarterData = async () => {
    if (!user) return;
    setSeedingCloud(true);
    try {
      const listId1 = makeId('list');
      const listId2 = makeId('list');
      const ownerName = (user.displayName || user.email || 'Власник').slice(
        0,
        80
      );

      await setDoc(doc(db, 'lists', listId1), {
        title: 'Сільпо / Продукти додому',
        color: 'amber',
        ownerId: user.uid,
        ownerName,
        isSharedWithFamily: true,
        familyTags: ['Чоловік', 'Вся сім’я'],
        memberIds: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'lists', listId2), {
        title: 'Побутова хімія та Дім',
        color: 'emerald',
        ownerId: user.uid,
        ownerName,
        isSharedWithFamily: true,
        familyTags: ['Чоловік'],
        memberIds: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const c of INITIAL_DEMO_CATALOG.slice(0, 4)) {
        const cid = makeId('cat');
        await setDoc(doc(db, 'catalog', cid), {
          ownerId: user.uid,
          memberIds: [user.uid],
          listType: c.listType,
          productKeyword: c.productKeyword,
          brandTitle: c.brandTitle,
          category: c.category,
          note: c.note,
          photoUrl: c.photoUrl,
          priceText: c.priceText,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const starterItems = [
        {
          listId: listId1,
          name: 'Масло вершкове',
          quantity: '2 пачки',
          category: 'food' as CategoryKey,
          comment:
            'Натисни на «і» — там фото яке масло брати і яке НЕ купувати!',
          photoUrl: '',
          priceMode: 'range' as PriceMode,
          priceExact: 0,
          priceMin: 90,
          priceMax: 115,
        },
        {
          listId: listId1,
          name: 'Хліб на заквасці',
          quantity: '1 шт',
          category: 'food' as CategoryKey,
          comment: 'Свіжий гречаний з пекарні',
          photoUrl: '/src/assets/images/bread_sourdough_loaf_1796626314779.jpg',
          priceMode: 'exact' as PriceMode,
          priceExact: 50,
          priceMin: 0,
          priceMax: 0,
        },
        {
          listId: listId1,
          name: 'Молоко 2.5%',
          quantity: '2 л',
          category: 'food' as CategoryKey,
          comment: '',
          photoUrl: '',
          priceMode: 'none' as PriceMode,
          priceExact: 0,
          priceMin: 0,
          priceMax: 0,
        },
        {
          listId: listId2,
          name: 'Капсули для прання',
          quantity: '1 уп',
          category: 'chemistry' as CategoryKey,
          comment: 'Без фосфатів',
          photoUrl: '',
          priceMode: 'range' as PriceMode,
          priceExact: 0,
          priceMin: 260,
          priceMax: 320,
        },
      ];

      for (const st of starterItems) {
        const iid = makeId('item');
        await setDoc(doc(db, 'items', iid), {
          listId: st.listId,
          ownerId: user.uid,
          memberIds: [user.uid],
          name: st.name,
          quantity: st.quantity,
          category: st.category,
          completed: false,
          comment: st.comment,
          photoUrl: st.photoUrl,
          priceMode: st.priceMode,
          priceExact: st.priceExact,
          priceMin: st.priceMin,
          priceMax: st.priceMax,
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
    setJustAddedToast(`Додано «${cleanName}»`);
    setTimeout(() => setJustAddedToast(null), 2000);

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
        },
        ...prev,
      ]);
      return;
    }

    const newId = makeId('item');
    try {
      await setDoc(doc(db, 'items', newId), {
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
      handleFirestoreError(err, OperationType.CREATE, `items/${newId}`);
    }
  };

  const handleToggleItemCompleted = async (item: ShoppingItem) => {
    const nextCompleted = !item.completed;
    if (!user) {
      setDemoItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, completed: nextCompleted } : i
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'items', item.id), {
        completed: nextCompleted,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `items/${item.id}`);
    }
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
    if (!user) {
      setDemoItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, ...updates } : i))
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'items', itemId), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `items/${itemId}`);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!user) {
      setDemoItems((prev) => prev.filter((i) => i.id !== itemId));
      return;
    }

    try {
      await deleteDoc(doc(db, 'items', itemId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `items/${itemId}`);
    }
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
      for (const it of sourceItems) {
        const newItemId = makeId('item');
        await setDoc(doc(db, 'items', newItemId), {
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
      setSelectedListId(newListId);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `lists/${newListId}`);
    }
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

    for (const item of purchasedItemsInView) {
      try {
        await deleteDoc(doc(db, 'items', item.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `items/${item.id}`);
      }
    }
  };

  const handleSaveListSettings = async (data: {
    title: string;
    color: ListColorKey;
    isSharedWithFamily: boolean;
    familyTags: string[];
  }) => {
    if (!user) {
      if (editingList) {
        setDemoLists((prev) =>
          prev.map((l) => (l.id === editingList.id ? { ...l, ...data } : l))
        );
      } else {
        const newList: ShoppingList = {
          id: makeId('demo_list'),
          ...data,
          ownerId: 'demo_user',
          ownerName: 'Олена',
          memberIds: ['demo_user'],
        };
        setDemoLists((prev) => [...prev, newList]);
        setSelectedListId(newList.id);
      }
      return;
    }

    if (editingList) {
      try {
        await updateDoc(doc(db, 'lists', editingList.id), {
          title: data.title,
          color: data.color,
          isSharedWithFamily: data.isSharedWithFamily,
          familyTags: data.familyTags,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `lists/${editingList.id}`
        );
      }
    } else {
      const newId = makeId('list');
      const ownerName = (user.displayName || user.email || 'Власник').slice(
        0,
        80
      );
      try {
        await setDoc(doc(db, 'lists', newId), {
          title: data.title,
          color: data.color,
          ownerId: user.uid,
          ownerName,
          isSharedWithFamily: data.isSharedWithFamily,
          familyTags: data.familyTags,
          memberIds: [user.uid],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedListId(newId);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `lists/${newId}`);
      }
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

    try {
      await deleteDoc(doc(db, 'lists', listId));
      if (selectedListId === listId) {
        const remaining = lists.filter((l) => l.id !== listId);
        setSelectedListId(remaining[0]?.id || 'ALL');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `lists/${listId}`);
    }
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
    try {
      await setDoc(doc(db, 'catalog', newId), {
        ownerId: user.uid,
        memberIds: [user.uid],
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `catalog/${newId}`);
    }
  };

  const handleDeleteCatalogProduct = async (id: string) => {
    if (!user) {
      setDemoCatalog((prev) => prev.filter((c) => c.id !== id));
      return;
    }

    try {
      await deleteDoc(doc(db, 'catalog', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `catalog/${id}`);
    }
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
      await updateDoc(ref, {
        memberIds: updatedMembers,
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        message: `Список «${data.title}» успішно підключено до вашого акаунту!`,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lists/${cleanCode}`);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12">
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
            onClick={() => setActiveSection('settings')}
            title="Налаштування категорій та сім’ї"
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
            {/* Starter Data Seed Banner when user signed in with empty DB */}
            {user && lists.length === 0 && (
              <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 space-y-3">
                <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  Ваш хмарний акаунт порожній. Завантажте готові приклади списків та карток «Масло (що брати / що НЕ брати)» або створіть власний список у меню.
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
                      ? 'Створення списків...'
                      : 'Заповнити стартовими списками'}
                  </span>
                </button>
              </div>
            )}

            {/* Focused Active List Top Bar: List Title (Left) + Three Dots Menu (Right) */}
            <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-3.5 sm:px-6 sm:py-5">
              <div className="flex items-center justify-between gap-2 sm:gap-3">
                {/* Left: Active List Title & Metadata */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {activeList ? (
                        <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              LIST_COLORS[activeList.color]?.dotClass ||
                              'bg-amber-600'
                            }`}
                          />
                          <span className="truncate">
                            {activeList.isSharedWithFamily
                              ? `Сім’я: ${
                                  activeList.familyTags.join(', ') || 'Спільний'
                                }`
                              : 'Особистий список'}
                          </span>
                        </span>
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

                    <h1 className="text-lg sm:text-2xl font-bold text-stone-900 dark:text-stone-100 break-words leading-snug mt-0.5">
                      {activeList ? activeList.title : 'Загальний список'}
                    </h1>
                  </div>
                </div>

                {/* Right: Three-Dots (⋮) Overflow Menu */}
                <div className="flex items-center shrink-0">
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
                          disabled={!activeList || lists.length <= 1}
                          onClick={async () => {
                            if (!activeList || lists.length <= 1) return;
                            setMoreMenuOpen(false);
                            await handleDeleteList(activeList.id);
                          }}
                          className={`w-full px-5 py-3.5 text-left text-base font-normal transition-colors ${
                            activeList && lists.length > 1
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
                          onClick={handleClearPurchased}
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
            </div>

            {/* Categorized Shopping Items List */}
            {visibleItems.length === 0 ? (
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
                {renderCategories.map((categoryMeta) => {
                  const groupItems = visibleItems.filter(
                    (i) => i.category === categoryMeta.key
                  );
                  if (groupItems.length === 0) return null;

                  // Sort unbought first
                  const sortedGroup = [...groupItems].sort(
                    (a, b) => Number(a.completed) - Number(b.completed)
                  );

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
                          {groupItems.filter((i) => !i.completed).length}{' '}
                          активних / {groupItems.length}
                        </span>
                      </div>

                      {/* Group Items Rows: Minimalist per user request (ONLY Name & Quantity, plus uniform small square "і" button with 44x44px tap area) */}
                      <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                        {sortedGroup.map((item) => {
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
                              className={`min-h-[54px] px-3 sm:px-5 py-2 flex items-center justify-between gap-1.5 sm:gap-3 transition-colors ${
                                item.completed
                                  ? 'bg-stone-50/60 dark:bg-stone-900/40'
                                  : 'hover:bg-stone-50/80 dark:hover:bg-stone-800/30'
                              }`}
                            >
                              {/* Left: Checkbox + Name + Quantity (if present) */}
                              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleItemCompleted(item)
                                  }
                                  aria-label={
                                    item.completed
                                      ? 'Позначити як некуплене'
                                      : 'Позначити як куплене'
                                  }
                                  className="min-w-[42px] min-h-[42px] -ml-1.5 flex items-center justify-center shrink-0"
                                >
                                  <span
                                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                      item.completed
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'border-stone-300 dark:border-stone-600 hover:border-amber-600'
                                    }`}
                                  >
                                    {item.completed && (
                                      <Check className="w-4 h-4 stroke-[2.5]" />
                                    )}
                                  </span>
                                </button>

                                <div className="min-w-0 flex-1 flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                                  <span
                                    onClick={() =>
                                      handleToggleItemCompleted(item)
                                    }
                                    className={`text-sm sm:text-base font-medium cursor-pointer select-none break-words ${
                                      item.completed
                                        ? 'line-through text-stone-400 dark:text-stone-500'
                                        : 'text-stone-900 dark:text-stone-100'
                                    }`}
                                  >
                                    {item.name}
                                  </span>

                                  {item.quantity && (
                                    <span
                                      className={`text-xs sm:text-sm font-mono tabular-nums ${
                                        item.completed
                                          ? 'text-stone-400'
                                          : 'text-amber-700 dark:text-amber-400 font-semibold'
                                      }`}
                                    >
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
                                      <span className="truncate">{parentList.title}</span>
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
              </div>
            )}

            {/* Single Floating '+' Button at the bottom to open Add Product Modal */}
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('food');
                setAddProductOpen(true);
              }}
              aria-label="Додати новий продукт"
              className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-8 right-5 z-30 w-14 h-14 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white shadow-lg shadow-amber-600/25 flex items-center justify-center transition-all"
            >
              <Plus className="w-7 h-7 stroke-[2.5]" />
            </button>
          </div>
        )}

        {activeSection === 'whitelist' && (
          <CatalogSection
            listType="whitelist"
            catalog={catalog}
            onAddCatalogProduct={handleAddCatalogProduct}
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
              try {
                await setDoc(doc(db, 'items', newId), {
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
                handleFirestoreError(
                  err,
                  OperationType.CREATE,
                  `items/${newId}`
                );
              }
            }}
          />
        )}

        {activeSection === 'blacklist' && (
          <CatalogSection
            listType="blacklist"
            catalog={catalog}
            onAddCatalogProduct={handleAddCatalogProduct}
            onDeleteCatalogProduct={handleDeleteCatalogProduct}
            onQuickAddToShoppingList={async () => {}}
          />
        )}

        {activeSection === 'settings' && (
          <FamilySection
            lists={lists}
            categories={categories}
            onUpdateCategories={handleUpdateCategories}
            onJoinListByCode={handleJoinListByCode}
            onOpenListSettings={(list) => {
              setEditingList(list);
              setListModalOpen(true);
            }}
          />
        )}
      </main>

      {/* AUTHORIZATION & ACCOUNT MODAL (Opened by Person Icon in Top-Right) */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 p-6 space-y-5 shadow-2xl"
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
                    await signOut(auth);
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

                <button
                  type="button"
                  onClick={handleSignIn}
                  className="w-full h-12 rounded-2xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Увійти через Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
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
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-start"
          onClick={() => setBurgerOpen(false)}
        >
          <div
            className="w-80 max-w-[86vw] h-full bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 flex flex-col justify-between shadow-2xl overflow-hidden"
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
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4 sm:space-y-5">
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
                        Всі {lists.length} списки разом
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
                                ? `Сім’я: ${
                                    list.familyTags.length > 0
                                      ? list.familyTags.join(', ')
                                      : 'Спільний'
                                  }`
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
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAddProductOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 space-y-4 shadow-2xl overflow-hidden"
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
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="flex-1 min-w-0 h-11 sm:h-12 px-3 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {categories.map((cat) => (
                      <option key={cat.key} value={cat.key}>
                        {cat.label}
                      </option>
                    ))}
                  </select>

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
                  <select
                    value={targetListForAllView}
                    onChange={(e) => setTargetListForAllView(e.target.value)}
                    className="min-w-0 max-w-full h-10 px-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200"
                  >
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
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
          onClick={() => setActiveSection('settings')}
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
        onClose={() => setShareModalOpen(false)}
      />

      {/* Create / Edit Shopping List Modal */}
      <ListSettingsModal
        isOpen={listModalOpen}
        editingList={editingList}
        onClose={() => {
          setListModalOpen(false);
          setEditingList(null);
        }}
        onSave={handleSaveListSettings}
        onDelete={lists.length > 1 ? handleDeleteList : undefined}
      />
    </div>
  );
}
