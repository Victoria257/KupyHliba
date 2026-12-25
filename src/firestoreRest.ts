import type { User } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import {
  ShoppingList,
  ShoppingItem,
  CatalogProduct,
  CategoryKey,
  ListColorKey,
  PriceMode,
} from './types';

interface FirestoreRestDoc {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
  updateTime?: string;
}

interface RunQueryRow {
  document?: FirestoreRestDoc;
}

function extractDocId(fullName?: string): string {
  if (!fullName) return '';
  const idx = fullName.lastIndexOf('/');
  return idx >= 0 ? fullName.slice(idx + 1) : fullName;
}

function readString(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
  fallback = ''
): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' ? val : fallback;
}

function readBool(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
  fallback = false
): boolean {
  const val = fields?.[key]?.booleanValue;
  return typeof val === 'boolean' ? val : fallback;
}

function readNumber(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
  fallback = 0
): number {
  const field = fields?.[key];
  if (!field) return fallback;
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  if (typeof field.integerValue === 'string') {
    const n = Number(field.integerValue);
    return Number.isFinite(n) ? n : fallback;
  }
  if (typeof field.integerValue === 'number') return field.integerValue;
  return fallback;
}

function readStringArray(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): string[] {
  const arrayVal = fields?.[key]?.arrayValue as
    | { values?: Array<{ stringValue?: unknown }> }
    | undefined;
  const values = arrayVal?.values;
  if (!Array.isArray(values)) return [];
  return values
    .map((v) => (typeof v?.stringValue === 'string' ? v.stringValue : ''))
    .filter(Boolean);
}

function readTimestampMs(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): number {
  const ts = fields?.[key]?.timestampValue;
  if (typeof ts !== 'string' || !ts) return 0;
  const ms = Date.parse(ts);
  return Number.isFinite(ms) ? ms : 0;
}

async function runFirestoreQuery(
  endpoint: string,
  idToken: string,
  structuredQuery: Record<string, unknown>,
  timeoutMs = 8000
): Promise<FirestoreRestDoc[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ structuredQuery }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Firestore REST ${res.status}`);
    }
    const rows = (await res.json()) as RunQueryRow[];
    if (!Array.isArray(rows)) return [];
    const docs: FirestoreRestDoc[] = [];
    for (const row of rows) {
      if (row?.document) docs.push(row.document);
    }
    return docs;
  } finally {
    window.clearTimeout(timer);
  }
}

function mapRestItem(
  doc: FirestoreRestDoc,
  fallbackListId: string,
  uid: string
): ShoppingItem | null {
  const id = extractDocId(doc.name);
  const fields = doc.fields;
  if (!id || !fields) return null;

  const updatedAt =
    readTimestampMs(fields, 'updatedAt') ||
    (doc.updateTime ? Date.parse(doc.updateTime) || 0 : 0) ||
    readTimestampMs(fields, 'createdAt');

  const rawPriceMode = readString(fields, 'priceMode', 'none');
  const priceMode: PriceMode =
    rawPriceMode === 'exact' || rawPriceMode === 'range' ? rawPriceMode : 'none';

  return {
    id,
    listId: readString(fields, 'listId', fallbackListId),
    ownerId: readString(fields, 'ownerId', uid),
    memberIds: readStringArray(fields, 'memberIds').length
      ? readStringArray(fields, 'memberIds')
      : [uid],
    name: readString(fields, 'name', ''),
    quantity: readString(fields, 'quantity', ''),
    category: (readString(fields, 'category', 'food') || 'food') as CategoryKey,
    completed: readBool(fields, 'completed', false),
    comment: readString(fields, 'comment', ''),
    photoUrl: readString(fields, 'photoUrl', ''),
    priceMode,
    priceExact: readNumber(fields, 'priceExact', 0),
    priceMin: readNumber(fields, 'priceMin', 0),
    priceMax: readNumber(fields, 'priceMax', 0),
    updatedAt,
  };
}

export interface RestCloudSnapshot {
  lists: ShoppingList[];
  subItemsByList: Record<string, ShoppingItem[]>;
  loadedSubListIds: Record<string, boolean>;
  legacyItems: ShoppingItem[];
  catalog: CatalogProduct[];
}

export async function fetchCloudViaRest(
  firebaseUser: User,
  applyGuards: (items: ShoppingItem[]) => ShoppingItem[]
): Promise<RestCloudSnapshot> {
  const idToken = await firebaseUser.getIdToken();
  const uid = firebaseUser.uid;
  const projectId = encodeURIComponent(firebaseConfig.projectId);
  const databaseId = encodeURIComponent(firebaseConfig.firestoreDatabaseId);
  const rootQueryUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery`;

  const listDocs = await runFirestoreQuery(rootQueryUrl, idToken, {
    from: [{ collectionId: 'lists' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'memberIds' },
        op: 'ARRAY_CONTAINS',
        value: { stringValue: uid },
      },
    },
    limit: 50,
  });

  const lists: ShoppingList[] = listDocs
    .map((d): ShoppingList | null => {
      const id = extractDocId(d.name);
      if (!id || !d.fields) return null;
      const color = readString(d.fields, 'color', 'amber') as ListColorKey;
      const memberIds = readStringArray(d.fields, 'memberIds');
      return {
        id,
        title: readString(d.fields, 'title', 'Список'),
        color,
        ownerId: readString(d.fields, 'ownerId', uid),
        ownerName: readString(d.fields, 'ownerName', ''),
        isSharedWithFamily: readBool(d.fields, 'isSharedWithFamily', false),
        familyTags: readStringArray(d.fields, 'familyTags'),
        memberIds: memberIds.length ? memberIds : [uid],
      };
    })
    .filter((l): l is ShoppingList => l !== null);

  const subResults = await Promise.allSettled(
    lists.slice(0, 50).map(async (list) => {
      const subEndpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/lists/${encodeURIComponent(
        list.id
      )}:runQuery`;
      const docs = await runFirestoreQuery(subEndpoint, idToken, {
        from: [{ collectionId: 'items' }],
        limit: 500,
      });
      return { listId: list.id, docs };
    })
  );

  const [legacySettled, catalogSettled] = await Promise.allSettled([
    runFirestoreQuery(rootQueryUrl, idToken, {
      from: [{ collectionId: 'items' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'memberIds' },
          op: 'ARRAY_CONTAINS',
          value: { stringValue: uid },
        },
      },
      limit: 200,
    }),
    runFirestoreQuery(rootQueryUrl, idToken, {
      from: [{ collectionId: 'catalog' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'memberIds' },
          op: 'ARRAY_CONTAINS',
          value: { stringValue: uid },
        },
      },
      limit: 200,
    }),
  ]);

  const subItemsByList: Record<string, ShoppingItem[]> = {};
  const loadedSubListIds: Record<string, boolean> = {};
  for (const res of subResults) {
    if (res.status !== 'fulfilled') continue;
    const { listId, docs } = res.value;
    loadedSubListIds[listId] = true;
    const mapped = docs
      .map((d) => mapRestItem(d, listId, uid))
      .filter((it): it is ShoppingItem => it !== null);
    subItemsByList[listId] = applyGuards(mapped);
  }

  const legacyItems: ShoppingItem[] =
    legacySettled.status === 'fulfilled'
      ? applyGuards(
          legacySettled.value
            .map((d) => mapRestItem(d, '', uid))
            .filter((it): it is ShoppingItem => it !== null)
        )
      : [];

  const catalog: CatalogProduct[] =
    catalogSettled.status === 'fulfilled'
      ? catalogSettled.value
          .map((d): CatalogProduct | null => {
            const id = extractDocId(d.name);
            if (!id || !d.fields) return null;
            const listType =
              readString(d.fields, 'listType', 'whitelist') === 'blacklist'
                ? 'blacklist'
                : 'whitelist';
            const memberIds = readStringArray(d.fields, 'memberIds');
            return {
              id,
              ownerId: readString(d.fields, 'ownerId', uid),
              memberIds: memberIds.length ? memberIds : [uid],
              listType,
              productKeyword: readString(d.fields, 'productKeyword', ''),
              brandTitle: readString(d.fields, 'brandTitle', ''),
              category: (readString(d.fields, 'category', 'food') ||
                'food') as CategoryKey,
              note: readString(d.fields, 'note', ''),
              photoUrl: readString(d.fields, 'photoUrl', ''),
              priceText: readString(d.fields, 'priceText', ''),
            };
          })
          .filter((c): c is CatalogProduct => c !== null)
      : [];

  return {
    lists,
    subItemsByList,
    loadedSubListIds,
    legacyItems,
    catalog,
  };
}
