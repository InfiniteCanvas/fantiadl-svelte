import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { FantiaClient } from '$lib/server/fantia/client';
import { getSessionId } from '$lib/server/settings';
import { db } from '$lib/server/db';
import { posts, postContents } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { pickThumbUrl } from '$lib/server/fantia/types';

export const GET: RequestHandler = async ({ params }) => {
	const sessionId = await getSessionId();
	if (!sessionId) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const client = new FantiaClient(sessionId);
	const postJson = await client.getPostDetails(params.id);

	if (!postJson) {
		return json({ error: 'Failed to load post — Fantia may be rate-limiting requests' }, { status: 502 });
	}

	const thumbUrl = pickThumbUrl(postJson.thumb);

	// Upsert post
	await db
		.insert(posts)
		.values({
			id: String(postJson.id),
			fanclubId: String(postJson.fanclub.id),
			title: postJson.title,
			comment: postJson.comment,
			thumbUrl,
			postedAt: postJson.posted_at ? new Date(postJson.posted_at) : null,
			convertedAt: postJson.converted_at ? new Date(postJson.converted_at) : null
		})
		.onConflictDoUpdate({
			target: posts.id,
			set: {
				title: postJson.title,
				comment: postJson.comment,
				thumbUrl,
				postedAt: postJson.posted_at ? new Date(postJson.posted_at) : null,
				convertedAt: postJson.converted_at ? new Date(postJson.converted_at) : null
			}
		});

	// Check which contents are downloaded
	const downloadedContentIds = new Set(
		(
			await db
				.select({ id: postContents.id })
				.from(postContents)
				.where(eq(postContents.postId, String(postJson.id)))
				.all()
		).map((r) => r.id)
	);

	return json({
		post: {
			...postJson,
			post_contents: postJson.post_contents.map((c) => ({
				...c,
				downloaded: downloadedContentIds.has(String(c.id))
			}))
		}
	});
};
