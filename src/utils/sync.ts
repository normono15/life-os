import type { LifeOSData, SyncConfig } from '../types';
import { INITIAL_LIFE_OS_DATA } from '../data/initialData';

const DATA_KEY = 'hayati_os_data_v1';
const SYNC_KEY = 'hayati_os_sync_v1';
const GIST_FILENAME = 'hayati-os-data.json';

export function loadLocalData(): LifeOSData {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return INITIAL_LIFE_OS_DATA;
    return JSON.parse(raw) as LifeOSData;
  } catch {
    return INITIAL_LIFE_OS_DATA;
  }
}

export function saveLocalData(data: LifeOSData): void {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) {
      return { gistId: '', githubToken: '', lastSyncedAt: null, autoSync: false };
    }
    return JSON.parse(raw) as SyncConfig;
  } catch {
    return { gistId: '', githubToken: '', lastSyncedAt: null, autoSync: false };
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  localStorage.setItem(SYNC_KEY, JSON.stringify(config));
}

/**
 * Push local state to a private GitHub Gist so Android, PC, and the AI Assistant
 * all read and write the exact same live JSON source of truth.
 */
export async function pushToGitHubGist(
  data: LifeOSData,
  config: SyncConfig
): Promise<{ gistId: string; updatedAt: string }> {
  if (!config.githubToken.trim()) {
    throw new Error('أدخل GitHub Token أولاً لتفعيل المزامنة السحابية.');
  }

  const payload = {
    description: 'Hayati OS - Personal Schedule, Calendar, Tasks & Life Sync',
    public: false,
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(data, null, 2),
      },
    },
  };

  const url = config.gistId.trim()
    ? `https://api.github.com/gists/${config.gistId.trim()}`
    : 'https://api.github.com/gists';

  const method = config.gistId.trim() ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${config.githubToken.trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`فشل الرفع على السحابة (${res.status}): ${errText.slice(0, 120)}`);
  }

  const json = await res.json();
  return {
    gistId: json.id,
    updatedAt: new Date().toISOString(),
  };
}

export async function pullFromGitHubGist(config: SyncConfig): Promise<LifeOSData> {
  if (!config.gistId.trim() || !config.githubToken.trim()) {
    throw new Error('أدخل Gist ID و GitHub Token أولاً.');
  }

  const res = await fetch(`https://api.github.com/gists/${config.gistId.trim()}`, {
    headers: {
      Authorization: `Bearer ${config.githubToken.trim()}`,
      Accept: 'application/vnd.github+json',
    },
  });

  if (!res.ok) {
    throw new Error(`فشل السحب من السحابة (${res.status})`);
  }

  const json = await res.json();
  const file = json.files?.[GIST_FILENAME];
  if (!file?.content) {
    throw new Error('لم يتم العثور على ملف البيانات داخل الـ Gist.');
  }

  return JSON.parse(file.content) as LifeOSData;
}
