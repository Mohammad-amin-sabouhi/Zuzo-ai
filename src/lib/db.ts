import { get, set } from 'idb-keyval';

/** Chats and other bulk data live in IndexedDB so long conversations and
 *  image attachments never hit the localStorage quota. */
const CHATS_KEY = 'zuzo.chats.v1';
const PROJECTS_KEY = 'zuzo.projects.v1';
const PROMPTS_KEY = 'zuzo.prompts.v1';
const GALLERY_KEY = 'zuzo.gallery.v1';

export async function loadGallery<T>(fallback: T): Promise<T> {
  try {
    const value = await get<T>(GALLERY_KEY);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function saveGallery<T>(value: T): Promise<void> {
  try {
    await set(GALLERY_KEY, value);
  } catch (err) {
    console.warn('zuzo: could not persist gallery', err);
  }
}

export async function loadChats<T>(fallback: T): Promise<T> {
  try {
    const value = await get<T>(CHATS_KEY);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function saveChats<T>(chats: T): Promise<void> {
  try {
    await set(CHATS_KEY, chats);
  } catch (err) {
    console.warn('zuzo: could not persist chats', err);
  }
}

export async function loadProjects<T>(fallback: T): Promise<T> {
  try {
    const value = await get<T>(PROJECTS_KEY);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function saveProjects<T>(projects: T): Promise<void> {
  try {
    await set(PROJECTS_KEY, projects);
  } catch (err) {
    console.warn('zuzo: could not persist projects', err);
  }
}

export async function loadPrompts<T>(fallback: T): Promise<T> {
  try {
    const value = await get<T>(PROMPTS_KEY);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function savePrompts<T>(value: T): Promise<void> {
  try {
    await set(PROMPTS_KEY, value);
  } catch (err) {
    console.warn('zuzo: could not persist prompts', err);
  }
}
