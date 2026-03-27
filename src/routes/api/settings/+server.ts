import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getDownloadPath,
	setDownloadPath,
	getMaxConcurrency,
	setMaxConcurrency
} from '$lib/server/settings';

export const GET: RequestHandler = async () => {
	const [downloadPath, maxConcurrency] = await Promise.all([
		getDownloadPath(),
		getMaxConcurrency()
	]);
	return json({ downloadPath, maxConcurrency });
};

export const PUT: RequestHandler = async ({ request }) => {
	const body = await request.json();

	if (body.downloadPath !== undefined) {
		await setDownloadPath(body.downloadPath);
	}
	if (body.maxConcurrency !== undefined) {
		const n = Math.min(10, Math.max(1, parseInt(body.maxConcurrency, 10) || 3));
		await setMaxConcurrency(n);

		// Update running download manager
		try {
			const { getDownloadManager } = await import('$lib/server/instance');
			const manager = await getDownloadManager();
			await manager.setConcurrency(n);
		} catch {}
	}

	return json({ success: true });
};
