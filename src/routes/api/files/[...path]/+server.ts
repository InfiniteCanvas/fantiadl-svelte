import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import fs from 'node:fs';
import path from 'node:path';
import { getDownloadPath } from '$lib/server/settings';
import { isPathWithin } from '$lib/server/downloads/storage';

export const GET: RequestHandler = async ({ params }) => {
	const requestedPath = params.path;
	if (!requestedPath) {
		throw error(400, 'No file path specified');
	}

	const basePath = await getDownloadPath();
	const resolvedBase = path.resolve(basePath);
	const resolvedFile = path.resolve(resolvedBase, requestedPath);

	// Path traversal protection
	if (!isPathWithin(resolvedBase, resolvedFile)) {
		throw error(403, 'Access denied');
	}

	try {
		const stat = await fs.promises.stat(resolvedFile);
		if (!stat.isFile()) {
			throw error(404, 'Not a file');
		}
	} catch (err: any) {
		if (err.code === 'ENOENT') {
			throw error(404, 'File not found');
		}
		throw error(500, 'Error reading file');
	}

	const ext = path.extname(resolvedFile).toLowerCase();
	const mimeTypes: Record<string, string> = {
		'.jpg': 'image/jpeg',
		'.jpeg': 'image/jpeg',
		'.png': 'image/png',
		'.gif': 'image/gif',
		'.webp': 'image/webp',
		'.mp4': 'video/mp4',
		'.webm': 'video/webm',
		'.pdf': 'application/pdf',
		'.zip': 'application/zip',
		'.txt': 'text/plain'
	};

	const contentType = mimeTypes[ext] || 'application/octet-stream';

	const fileStream = fs.createReadStream(resolvedFile);

	return new Response(
		new ReadableStream({
			start(controller) {
				fileStream.on('data', (chunk) => controller.enqueue(chunk));
				fileStream.on('end', () => controller.close());
				fileStream.on('error', (err) => controller.error(err));
			},
			cancel() {
				fileStream.destroy();
			}
		}),
		{
			headers: {
				'Content-Type': contentType,
				'Content-Length': String((await fs.promises.stat(resolvedFile)).size),
				'Cache-Control': 'public, max-age=86400'
			}
		}
	);
};
