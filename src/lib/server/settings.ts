import { db } from '$lib/server/db';
import { settings } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export async function getSetting(key: string): Promise<string | null> {
	const row = await db.select().from(settings).where(eq(settings.key, key)).get();
	return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
	await db
		.insert(settings)
		.values({ key, value })
		.onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getSessionId(): Promise<string | null> {
	return getSetting('sessionId');
}

export async function setSessionId(value: string): Promise<void> {
	await setSetting('sessionId', value);
}

export async function clearSessionId(): Promise<void> {
	await db.delete(settings).where(eq(settings.key, 'sessionId'));
}

export async function getDownloadPath(): Promise<string> {
	return (await getSetting('downloadPath')) ?? './downloads';
}

export async function setDownloadPath(value: string): Promise<void> {
	await setSetting('downloadPath', value);
}

export async function getMaxConcurrency(): Promise<number> {
	const val = await getSetting('maxConcurrency');
	return val ? parseInt(val, 10) : 3;
}

export async function setMaxConcurrency(value: number): Promise<void> {
	await setSetting('maxConcurrency', String(value));
}
