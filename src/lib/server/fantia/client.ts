import type {
	UserInfo,
	FanclubDetails,
	PostDetails,
	TimelinePage,
	FanclubPostEntry
} from './types';
import { extractCsrfToken, extractFanclubPostIds, extractPaidFanclubIds } from './html-parser';

const DOMAIN = 'fantia.jp';
const ME_API = 'https://fantia.jp/api/v1/me';
const FANCLUB_API = 'https://fantia.jp/api/v1/fanclubs/{}';
const FANCLUBS_FOLLOWING_API = 'https://fantia.jp/api/v1/me/fanclubs';
const FANCLUBS_PAID_HTML = 'https://fantia.jp/mypage/users/plans?type=not_free&page={}';
const FANCLUB_POSTS_HTML = 'https://fantia.jp/fanclubs/{}/posts?page={}';
const POST_API = 'https://fantia.jp/api/v1/posts/{}';
const POST_URL = 'https://fantia.jp/posts/{}';
const TIMELINES_API = 'https://fantia.jp/api/v1/me/timelines/posts?page={}&per=24';

const RETRY_STATUS_CODES = [429, 500, 502, 503, 504, 507, 508];
const MAX_RETRIES = 5;
const MIN_DELAY_MS = 500;
const CACHE_TTL_MS = 5 * 60 * 1000;

// In-memory response cache shared across all FantiaClient instances
const responseCache = new Map<string, { body: string; status: number; headers: Record<string, string>; expiresAt: number }>();

function getCached(url: string): Response | null {
	const entry = responseCache.get(url);
	if (!entry) return null;
	if (Date.now() > entry.expiresAt) {
		responseCache.delete(url);
		return null;
	}
	return new Response(entry.body, { status: entry.status, headers: entry.headers });
}

function setCache(url: string, res: Response, body: string): void {
	responseCache.set(url, {
		body,
		status: res.status,
		headers: Object.fromEntries(res.headers.entries()),
		expiresAt: Date.now() + CACHE_TTL_MS
	});
}

export function clearResponseCache(): void {
	responseCache.clear();
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
	url: string,
	options: RequestInit = {},
	sessionId: string
): Promise<Response> {
	let lastError: Error | null = null;

	for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
		const delay = attempt === 1 ? 0 : Math.pow(2, attempt - 1) * 1000;

		if (delay > 0) {
			await sleep(delay);
		}

		const cookie = `_session_id=${sessionId}`;
		const headers = new Headers(options.headers);
		headers.set('Cookie', cookie);
		if (!headers.has('User-Agent')) {
			headers.set('User-Agent', 'fantiadl-web/1.0');
		}

		try {
			const res = await fetch(url, { ...options, headers, redirect: 'follow' });

			if (RETRY_STATUS_CODES.includes(res.status) && attempt < MAX_RETRIES) {
				lastError = new Error(`HTTP ${res.status}`);
				continue;
			}

			return res;
		} catch (err) {
			lastError = err instanceof Error ? err : new Error(String(err));
			if (attempt < MAX_RETRIES) continue;
		}
	}

	throw lastError ?? new Error('Request failed after retries');
}

export class FantiaClient {
	private sessionId: string;
	private lastRequestTime = 0;
	private csrfToken = '';

	constructor(sessionId: string) {
		this.sessionId = sessionId;
	}

	private async request(url: string, options: RequestInit = {}): Promise<Response> {
		const cached = getCached(url);
		if (cached) return cached;

		const elapsed = Date.now() - this.lastRequestTime;
		if (elapsed < MIN_DELAY_MS) {
			await sleep(MIN_DELAY_MS - elapsed);
		}
		this.lastRequestTime = Date.now();

		// Inject CSRF token into AJAX requests
		const headers = new Headers(options.headers);
		if (headers.has('X-Requested-With') && this.csrfToken) {
			headers.set('X-CSRF-Token', this.csrfToken);
		}
		const res = await fetchWithRetry(url, { ...options, headers }, this.sessionId);

		if (res.ok) {
			const clone = res.clone();
			const body = await clone.text();
			setCache(url, res, body);

			// Extract CSRF token from HTML responses
			const contentType = res.headers.get('content-type') ?? '';
			if (contentType.includes('text/html') && !this.csrfToken) {
				const token = extractCsrfToken(body);
				if (token) this.csrfToken = token;
			}
		}

		return res;
	}

	async validateSession(): Promise<UserInfo> {
		const res = await this.request(ME_API);
		if (res.status !== 200 && res.status !== 304) {
			throw new Error('Invalid session');
		}
		return res.json();
	}

	async getFollowedFanclubIds(): Promise<number[]> {
		const res = await this.request(FANCLUBS_FOLLOWING_API);
		const data = await res.json();
		return data.fanclub_ids as number[];
	}

	async getFanclubDetails(fanclubId: number): Promise<FanclubDetails> {
		const res = await this.request(FANCLUB_API.replace('{}', String(fanclubId)));
		const data = await res.json();
		return data.fanclub as FanclubDetails;
	}

	async getFanclubPosts(
		fanclubId: number,
		page: number = 1
	): Promise<FanclubPostEntry[]> {
		const url = FANCLUB_POSTS_HTML.replace('{}', String(fanclubId)).replace(
			'{}',
			String(page)
		);
		const res = await this.request(url);
		const html = await res.text();
		return extractFanclubPostIds(html);
	}

	async getPostDetails(postId: string | number): Promise<PostDetails | null> {
		const id = String(postId);

		// Ensure we have a CSRF token (needed for the post API)
		if (!this.csrfToken) {
			await this.ensureCsrfToken();
		}

		const res = await this.request(POST_API.replace('{}', id), {
			headers: { 'X-Requested-With': 'XMLHttpRequest' }
		});
		const data = await res.json();
		return (data.post as PostDetails) ?? null;
	}

	private async ensureCsrfToken(): Promise<void> {
		// Fetch the post HTML page to extract the CSRF token (matches Python impl)
		const res = await fetchWithRetry(
			POST_URL.replace('{}', '1'),
			{},
			this.sessionId
		);
		console.log(`[DEBUG ensureCsrfToken] status=${res.status} url=${POST_URL.replace('{}', '1')}`);
		if (res.ok) {
			const html = await res.text();
			const token = extractCsrfToken(html);
			console.log(`[DEBUG ensureCsrfToken] token=${token ? token.substring(0, 10) + '...' : 'EMPTY'} htmlLen=${html.length}`);
			if (token) this.csrfToken = token;
		}
	}

	async getTimelinePosts(page: number = 1): Promise<TimelinePage> {
		const url = TIMELINES_API.replace('{}', String(page)).replace('{}', '24');
		const res = await this.request(url);
		return res.json();
	}

	async getPaidFanclubIds(page: number = 1): Promise<string[]> {
		const url = FANCLUBS_PAID_HTML.replace('{}', String(page));
		const res = await this.request(url);
		const html = await res.text();
		return extractPaidFanclubIds(html);
	}

	async downloadFile(url: string): Promise<Response> {
		return this.request(url);
	}

	async headFile(url: string): Promise<Response> {
		return this.request(url, { method: 'HEAD' });
	}
}
