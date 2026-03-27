import { getSessionId } from '$lib/server/settings';
import { FantiaClient } from '$lib/server/fantia/client';
import type { Handle } from '@sveltejs/kit';

let cachedAuth: { user: any; authenticated: true; expiresAt: number } | null = null;
const AUTH_CACHE_TTL_MS = 5 * 60 * 1000;

export const handle: Handle = async ({ event, resolve }) => {
	const sessionId = await getSessionId();

	if (sessionId) {
		if (cachedAuth && Date.now() < cachedAuth.expiresAt) {
			event.locals.user = cachedAuth.user;
			event.locals.authenticated = cachedAuth.authenticated;
		} else {
			try {
				const client = new FantiaClient(sessionId);
				const user = await client.validateSession();
				cachedAuth = { user, authenticated: true, expiresAt: Date.now() + AUTH_CACHE_TTL_MS };
				event.locals.user = user;
				event.locals.authenticated = true;
			} catch {
				cachedAuth = null;
				event.locals.user = null;
				event.locals.authenticated = false;
			}
		}
	} else {
		cachedAuth = null;
		event.locals.user = null;
		event.locals.authenticated = false;
	}

	return resolve(event);
};
