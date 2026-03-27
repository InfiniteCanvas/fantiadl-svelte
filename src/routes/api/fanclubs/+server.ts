import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { FantiaClient } from '$lib/server/fantia/client';
import { getSessionId } from '$lib/server/settings';
import { db } from '$lib/server/db';
import { fanclubs } from '$lib/server/db/schema';

export const GET: RequestHandler = async ({ url }) => {
	const sessionId = await getSessionId();
	if (!sessionId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const refresh = url.searchParams.get('refresh') === 'true';

	if (!refresh) {
		const cached = await db.select().from(fanclubs).all();
		if (cached.length > 0) {
			return json({ fanclubs: cached });
		}
	}

	const client = new FantiaClient(sessionId);
	const fanclubIds = await client.getFollowedFanclubIds();

	const result = [];
	for (const id of fanclubIds) {
		try {
			const details = await client.getFanclubDetails(id);
			result.push({
				id: String(details.id),
				creatorName: details.creator_name,
				fanclubName: details.name,
				description: details.description,
				iconUrl: details.icon?.original ?? null,
				coverUrl: details.cover?.original ?? null,
				postCount: details.post_count,
				hasPaidPlan: !!details.plan,
				lastSyncedAt: new Date()
			});
		} catch {
			// Skip fanclubs that fail
		}
	}

	// Upsert to DB
	for (const fc of result) {
		await db
			.insert(fanclubs)
			.values(fc)
			.onConflictDoUpdate({
				target: fanclubs.id,
				set: {
					creatorName: fc.creatorName,
					fanclubName: fc.fanclubName,
					description: fc.description,
					iconUrl: fc.iconUrl,
					coverUrl: fc.coverUrl,
					postCount: fc.postCount,
					hasPaidPlan: fc.hasPaidPlan,
					lastSyncedAt: fc.lastSyncedAt
				}
			});
	}

	return json({ fanclubs: result });
};
