import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { FantiaClient } from '$lib/server/fantia/client';
import { getSessionId } from '$lib/server/settings';
import { db } from '$lib/server/db';
import { fanclubs, posts } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { pickThumbUrl } from '$lib/server/fantia/types';

export const GET: RequestHandler = async ({ params, url }) => {
	const sessionId = await getSessionId();
	if (!sessionId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const fanclubId = params.id;
	const page = parseInt(url.searchParams.get('page') || '1', 10);

	const client = new FantiaClient(sessionId);

	// Get fanclub details
	let fanclub;
	try {
		const details = await client.getFanclubDetails(Number(fanclubId));
		fanclub = {
			id: String(details.id),
			creatorName: details.creator_name,
			fanclubName: details.name,
			description: details.description,
			iconUrl: details.icon?.original ?? null,
			coverUrl: details.cover?.original ?? null,
			postCount: details.post_count,
			hasPaidPlan: !!details.plan
		};
	} catch {
		return json({ error: 'Failed to fetch fanclub details' }, { status: 500 });
	}

	// Get posts
	const postEntries = await client.getFanclubPosts(Number(fanclubId), page);

	// Fetch post details for each
	const postsList = [];
	for (const entry of postEntries) {
		// Check cache first
		const cached = await db.select().from(posts).where(eq(posts.id, entry.postId)).get();
		if (cached) {
			postsList.push(cached);
			continue;
		}

		// Fetch minimal info from the post page
		try {
			const postDetails = await client.getPostDetails(entry.postId);
			if (!postDetails) throw new Error('post details unavailable');
			const thumbUrl = pickThumbUrl(postDetails.thumb);
			await db
				.insert(posts)
				.values({
					id: String(postDetails.id),
					fanclubId: String(postDetails.fanclub.id),
					title: postDetails.title,
					comment: postDetails.comment,
					thumbUrl,
					postedAt: postDetails.posted_at ? new Date(postDetails.posted_at) : null,
					convertedAt: postDetails.converted_at
						? new Date(postDetails.converted_at)
						: null
				})
				.onConflictDoUpdate({
					target: posts.id,
					set: {
						title: postDetails.title,
						comment: postDetails.comment,
						thumbUrl,
						postedAt: postDetails.posted_at ? new Date(postDetails.posted_at) : null,
						convertedAt: postDetails.converted_at
							? new Date(postDetails.converted_at)
							: null
					}
				});

			postsList.push({
				id: String(postDetails.id),
				fanclubId: String(postDetails.fanclub.id),
				title: postDetails.title,
				comment: postDetails.comment,
				thumbUrl,
				postedAt: postDetails.posted_at ? new Date(postDetails.posted_at) : null,
				convertedAt: postDetails.converted_at
					? new Date(postDetails.converted_at)
					: null,
				downloadComplete: false
			});
		} catch {
			postsList.push({
				id: entry.postId,
				fanclubId,
				title: `Post ${entry.postId}`,
				comment: null,
				thumbUrl: null,
				postedAt: entry.date,
				convertedAt: null,
				downloadComplete: false
			});
		}
	}

	const FANCLUB_PAGE_SIZE = 24;
	return json({ fanclub, posts: postsList, page, hasMore: postEntries.length >= FANCLUB_PAGE_SIZE });
};
