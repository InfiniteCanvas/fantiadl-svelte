import fs from 'node:fs';
import path from 'node:path';
import { URL } from 'node:url';
import { getDownloadPath } from '$lib/server/settings';
import { extname } from 'node:path';

const MIMETYPES: Record<string, string> = {
	'image/jpeg': '.jpg',
	'image/png': '.png',
	'image/gif': '.gif',
	'video/mp4': '.mp4',
	'video/webm': '.webm'
};

const UNICODE_CONTROL_MAP: Record<number, string> = Object.fromEntries(
	Array.from({ length: 32 }, (_, i) => [i, ''])
);

export function sanitizeForPath(value: string): string {
	let sanitized = value.replace(/[<>"?\\/:*|]/g, ' ');
	for (const [code, replacement] of Object.entries(UNICODE_CONTROL_MAP)) {
		sanitized = sanitized.replaceAll(String.fromCharCode(Number(code)), replacement);
	}
	return sanitized.replace(/[\s.]+$/, '');
}

export function guessExtension(mimetype: string, downloadUrl: string): string {
	const ext = MIMETYPES[mimetype];
	if (ext) return ext;

	try {
		const urlPath = new URL(downloadUrl).pathname;
		const parsed = extname(urlPath);
		if (parsed) return parsed;
	} catch {
		// not a valid URL
	}

	return '.unknown';
}

export async function ensureDir(dirPath: string): Promise<void> {
	await fs.promises.mkdir(dirPath, { recursive: true });
}

export async function getPostDir(creatorName: string, postId: string): Promise<string> {
	const basePath = await getDownloadPath();
	const dir = path.join(basePath, sanitizeForPath(creatorName), sanitizeForPath(postId));
	await ensureDir(dir);
	return dir;
}

export async function getContentDir(
	creatorName: string,
	postId: string,
	contentTitle: string
): Promise<string> {
	const postDir = await getPostDir(creatorName, postId);
	const dir = path.join(postDir, sanitizeForPath(contentTitle));
	await ensureDir(dir);
	return dir;
}

export async function fileExists(filePath: string, expectedSize?: number): Promise<boolean> {
	try {
		const stat = await fs.promises.stat(filePath);
		if (expectedSize !== undefined && stat.size !== expectedSize) return false;
		return true;
	} catch {
		return false;
	}
}

export function isPathWithin(parent: string, child: string): boolean {
	const relative = path.relative(parent, child);
	return !relative.startsWith('..') && !path.isAbsolute(relative);
}

export function getDownloadBaseUrl(): string {
	// Return the relative path from the project root
	return './downloads';
}
