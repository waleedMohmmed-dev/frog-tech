import type {
  Activity,
  AppSettings,
  Client,
  Milestone,
  OwnerAuthRecord,
  Payment,
  Project,
  ProjectNote,
  StoredImage,
  TimelineEvent,
} from '@/lib/types'

export const DB_NAME = 'pwms-db'
export const DB_VERSION = 2

export type StoreName =
  | 'clients'
  | 'projects'
  | 'payments'
  | 'activities'
  | 'images'
  | 'timelineEvents'
  | 'milestones'
  | 'projectNotes'
  | 'settings'
  | 'meta'

export interface SettingRecord {
  key: string
  value: unknown
}

export interface MetaRecord {
  key: string
  value: unknown
}

interface StoreSpec {
  name: StoreName
  keyPath: string
  indexes?: { name: string; keyPath: string; options?: IDBIndexParameters }[]
}

const STORES: StoreSpec[] = [
  {
    name: 'clients',
    keyPath: 'id',
    indexes: [
      { name: 'name', keyPath: 'name' },
      { name: 'createdAt', keyPath: 'createdAt' },
    ],
  },
  {
    name: 'projects',
    keyPath: 'id',
    indexes: [
      { name: 'clientId', keyPath: 'clientId' },
      { name: 'status', keyPath: 'status' },
      { name: 'createdAt', keyPath: 'createdAt' },
      { name: 'completionDate', keyPath: 'completionDate' },
    ],
  },
  {
    name: 'payments',
    keyPath: 'id',
    indexes: [
      { name: 'projectId', keyPath: 'projectId' },
      { name: 'clientId', keyPath: 'clientId' },
      { name: 'date', keyPath: 'date' },
    ],
  },
  {
    name: 'activities',
    keyPath: 'id',
    indexes: [
      { name: 'createdAt', keyPath: 'createdAt' },
      { name: 'projectId', keyPath: 'projectId' },
    ],
  },
  {
    name: 'images',
    keyPath: 'id',
    indexes: [{ name: 'projectId', keyPath: 'projectId' }],
  },
  {
    name: 'timelineEvents',
    keyPath: 'id',
    indexes: [{ name: 'projectId', keyPath: 'projectId' }],
  },
  {
    name: 'milestones',
    keyPath: 'id',
    indexes: [{ name: 'projectId', keyPath: 'projectId' }],
  },
  {
    name: 'projectNotes',
    keyPath: 'id',
    indexes: [{ name: 'projectId', keyPath: 'projectId' }],
  },
  { name: 'settings', keyPath: 'key' },
  { name: 'meta', keyPath: 'key' },
]

let dbPromise: Promise<IDBDatabase> | null = null

export function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available in this environment.'))
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onupgradeneeded = () => {
        const db = request.result
        const createdStores = new Set<string>()
        for (const spec of STORES) {
          if (db.objectStoreNames.contains(spec.name)) continue
          const store = db.createObjectStore(spec.name, { keyPath: spec.keyPath })
          for (const idx of spec.indexes ?? []) {
            store.createIndex(idx.name, idx.keyPath, idx.options)
          }
          createdStores.add(spec.name)
        }

        // v1 → v2 data migration: carry legacy project.notes text into the
        // new projectNotes store (only when that store was just created).
        // The original field is left untouched.
        if (createdStores.has('projectNotes') && db.objectStoreNames.contains('projects')) {
          const tx = request.transaction!
          const projectsReq = tx.objectStore('projects').getAll()
          projectsReq.onsuccess = () => {
            const notesStore = tx.objectStore('projectNotes')
            for (const p of projectsReq.result as Project[]) {
              if (!p.notes?.trim()) continue
              const note: ProjectNote = {
                id: `note_legacy_${p.id}`,
                projectId: p.id,
                content: p.notes,
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
              }
              notesStore.put(note)
            }
          }
        }
      }

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'))
      request.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another tab.'))
    })
  }
  return dbPromise
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly')
    const req = tx.objectStore(store).getAll()
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

export async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly')
    const req = tx.objectStore(store).get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function putOne<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).put(value)
    txDone(tx).then(resolve, reject)
  })
}

export async function deleteOne(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).delete(key)
    txDone(tx).then(resolve, reject)
  })
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).clear()
    txDone(tx).then(resolve, reject)
  })
}

export async function bulkPut<T>(store: StoreName, values: T[]): Promise<void> {
  if (values.length === 0) return
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    const os = tx.objectStore(store)
    for (const v of values) os.put(v)
    txDone(tx).then(resolve, reject)
  })
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const rec = await getOne<SettingRecord>('settings', key)
  return rec?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await putOne<SettingRecord>('settings', { key, value })
}

export type {
  Activity,
  AppSettings,
  Client,
  Milestone,
  OwnerAuthRecord,
  Payment,
  Project,
  ProjectNote,
  StoredImage,
  TimelineEvent,
}
