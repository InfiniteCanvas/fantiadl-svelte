import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { FantiaClient } from '$lib/server/fantia/client';
import { getSessionId, setSessionId, clearSessionId } from '$lib/server/settings';

export const GET: RequestHandler = async ({ locals }) => {
	return json({
		authenticated: locals.authenticated,
		user: locals.user
	});
};

export const POST: RequestHandler = async ({ request }) => {
	const { sessionId } = await request.json();

	if (!sessionId || typeof sessionId !== 'string') {
		return json({ error: 'sessionId is required' }, { status: 400 });
	}

	try {
		const client = new FantiaClient(sessionId);
		const user = await client.validateSession();
		await setSessionId(sessionId);
		return json({ success: true, user });
	} catch {
		return json({ error: 'Invalid session ID' }, { status: 401 });
	}
};

export const DELETE: RequestHandler = async () => {
	await clearSessionId();
	return json({ success: true });
};
