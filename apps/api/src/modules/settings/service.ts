import { prisma } from "@tara/db";
import { parseSetting, setTemperatureThresholds, SETTING_KEYS, type SettingKey, type Settings } from "@tara/shared";

const TTL_MS = 30_000;
const cache = new Map<string, { at: number; value: unknown }>();

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Settings[K];
  const row = await prisma.appSetting.findUnique({ where: { key } });
  let value: Settings[K];
  try {
    value = parseSetting(key, row ? JSON.parse(row.valueJson) : {});
  } catch {
    value = parseSetting(key, {}); // a value saved by an older version falls back to safe defaults
  }
  cache.set(key, { at: Date.now(), value });
  return value;
}

export async function getAllSettings(): Promise<Settings> {
  const entries = await Promise.all(SETTING_KEYS.map(async (k) => [k, await getSetting(k)] as const));
  return Object.fromEntries(entries) as unknown as Settings;
}

export async function saveSetting<K extends SettingKey>(key: K, input: unknown, userId: string): Promise<Settings[K]> {
  const value = parseSetting(key, input);
  const valueJson = JSON.stringify(value);
  await prisma.appSetting.upsert({
    where: { key },
    update: { valueJson, updatedById: userId },
    create: { key, valueJson, updatedById: userId },
  });
  await prisma.auditLog.create({
    data: { userId, action: "SETTINGS_UPDATED", entityType: "SETTING", entityId: key, detailJson: valueJson },
  });
  cache.delete(key);
  return value;
}

/** Hot and Warm cut-offs come from Tara's configuration. Refreshed at start and whenever it is saved. */
export async function loadTemperatureThresholds(): Promise<void> {
  const cfg = await prisma.aiAgentConfig.findUnique({ where: { id: "default" } });
  if (cfg) setTemperatureThresholds(cfg.hotThreshold, cfg.warmThreshold);
}
