import * as cheerio from 'cheerio';
import type { FanclubPostEntry } from './types';

export function extractCsrfToken(html: string): string {
	const $ = cheerio.load(html);
	return $('meta[name="csrf-token"]').attr('content') ?? '';
}

export function extractFanclubPostIds(html: string): FanclubPostEntry[] {
	const $ = cheerio.load(html);
	const posts: FanclubPostEntry[] = [];

	$('div.post').each((_, el) => {
		const $el = $(el);
		const link = $el.find('a.link-block').attr('href');
		if (!link) return;

		const postId = link.replace(/^\/posts\//, '');
		const dateText =
			$el.find('.post-date .mr-5').text() || $el.find('.post-date').text();
		if (!dateText) return;

		const date = new Date(dateText.trim());
		if (isNaN(date.getTime())) return;

		posts.push({ postId, date });
	});

	return posts;
}

export function extractPaidFanclubIds(html: string): string[] {
	const $ = cheerio.load(html);
	const ids: string[] = [];

	$('div.mb-5-children > div:nth-of-type(1) a[href^="/fanclubs"]').each((_, el) => {
		const href = $(el).attr('href');
		if (href) {
			ids.push(href.replace(/^\/fanclubs\//, ''));
		}
	});

	return ids;
}
