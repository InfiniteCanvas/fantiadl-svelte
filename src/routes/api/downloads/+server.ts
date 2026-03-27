import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDownloadManager } from '$lib/server/instance';
import { getSessionId } from '$lib/server/settings';
import { db } from '$lib/server/db';
import { downloadJobs } from '$lib/server/db/schema';

export const POST: RequestHandler = async ({ request }) => {
	const sessionId = await getSessionId();
	if (!sessionId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const { type, targetId } = await request.json();

	if (!type || !targetId || !['post', 'fanclub'].includes(type)) {
		return json({ error: 'Invalid request: type and targetId required' }, { status: 400 });
	}

	const manager = await getDownloadManager();
	const job = await manager.createJob(type, targetId);

	return json({ job }, { status: 201 });
};

export const GET: RequestHandler = async () => {
	const jobs = await db.select().from(downloadJobs).orderBy(downloadJobs.createdAt).all();
	return json({ jobs });
};
