import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDownloadManager } from '$lib/server/instance';
import { db } from '$lib/server/db';
import { downloadJobs } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const GET: RequestHandler = async ({ params }) => {
	const job = await db
		.select()
		.from(downloadJobs)
		.where(eq(downloadJobs.id, params.id))
		.get();

	if (!job) {
		return json({ error: 'Job not found' }, { status: 404 });
	}

	return json({ job });
};

export const DELETE: RequestHandler = async ({ params }) => {
	const manager = await getDownloadManager();
	const cancelled = await manager.cancelJob(params.id);

	if (!cancelled) {
		return json({ error: 'Job not found or already finished' }, { status: 404 });
	}

	return json({ success: true });
};
