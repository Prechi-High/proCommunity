type GalleryPermission = "granted" | "denied" | "prompt";
export type GalleryDirectory = FileSystemDirectoryHandle & {
  queryPermission?: (options: { mode: "read" }) => Promise<GalleryPermission>;
  requestPermission?: (options: { mode: "read" }) => Promise<GalleryPermission>;
  values: () => AsyncIterableIterator<FileSystemHandle>;
};

export function directoryPicker() {
  return (window as Window & {
    showDirectoryPicker?: (options: { mode: "read"; id: string }) => Promise<GalleryDirectory>;
  }).showDirectoryPicker?.bind(window);
}

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("unmask-moment-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("recent", { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function galleryDirectory(key: string, handle?: GalleryDirectory): Promise<GalleryDirectory | undefined> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("recent", handle ? "readwrite" : "readonly");
    const store = tx.objectStore("recent");
    let result = handle;
    if (handle) store.put({ key: `directory:${key}`, handle });
    else {
      const request = store.get(`directory:${key}`);
      request.onsuccess = () => { result = request.result?.handle as GalleryDirectory | undefined; };
    }
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

/** Read only the folder the user authorized. Limit traversal and retain the newest media. */
export async function recentDirectoryMedia(root: GalleryDirectory): Promise<File[]> {
  const folders: GalleryDirectory[] = [root];
  const files: File[] = [];
  let visited = 0;
  while (folders.length && visited < 1500) {
    const folder = folders.shift()!;
    for await (const entry of folder.values()) {
      if (++visited > 1500) break;
      if (entry.kind === "directory") folders.push(entry as GalleryDirectory);
      else if (entry.kind === "file" && /\.(jpe?g|png|webp|gif|heic|heif|mp4|mov|m4v|webm)$/i.test(entry.name)) {
        try {
          const file = await (entry as FileSystemFileHandle).getFile();
          if (file.size <= 50 * 1024 * 1024) files.push(file);
        } catch { /* The file may have moved while the folder was being read. */ }
      }
    }
  }
  return files.sort((a, b) => b.lastModified - a.lastModified).slice(0, 40);
}
