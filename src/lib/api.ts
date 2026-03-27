export interface UserInfo {
	id: number;
	icon: { original: string } | null;
	name: string;
	screen_name: string;
}

export interface Fanclub {
	id: string;
	creatorName: string;
	fanclubName: string;
	description: string | null;
	iconUrl: string | null;
	coverUrl: string | null;
	postCount: number | null;
	hasPaidPlan: boolean | null;
	lastSyncedAt: string | null;
}

export interface Post {
	id: string;
	fanclubId: string;
	title: string;
	comment: string | null;
	thumbUrl: string | null;
	postedAt: string | null;
	convertedAt: string | null;
	downloadComplete: boolean | null;
}

export interface PostContent {
	id: number;
	title: string | null;
	comment: string | null;
	category: string;
	visible_status: string;
	post_content_photos?: Array<{ url: { original: string } }>;
	download_uri?: string;
	filename?: string;
	embed_url?: string;
	parent_post: { id: number; title: string; url: string };
	downloaded?: boolean;
}

export interface PostDetails {
	post: {
		id: number;
		title: string;
		comment: string | null;
		thumb: { original: string } | null;
		posted_at: string;
		converted_at: string | null;
		fanclub: { id: number; creator_name: string; name: string };
		post_contents: PostContent[];
	};
}

export interface DownloadJob {
	id: string;
	type: 'fanclub' | 'post';
	targetId: string;
	status: string;
	totalFiles: number;
	completedFiles: number;
	failedFiles: number;
	error: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface Settings {
	downloadPath: string;
	maxConcurrency: number;
}

export interface AuthResponse {
	authenticated: boolean;
	user: UserInfo | null;
}

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
	const res = await fetch(url, options);
	if (!res.ok) {
		const body = await res.json().catch(() => ({ error: res.statusText }));
		throw new Error(body.error || `Request failed: ${res.status}`);
	}
	return res.json();
}

const FANTIA_HOSTS = ['fantia.jp', 'c.fantia.jp'];

export function proxyUrl(originalUrl: string): string {
	if (!originalUrl) return originalUrl;
	try {
		const parsed = new URL(originalUrl, 'https://fantia.jp');
		if (FANTIA_HOSTS.includes(parsed.hostname)) {
			return `/api/proxy?url=${encodeURIComponent(parsed.href)}`;
		}
	} catch {}
	return originalUrl;
}

export const api = {
	auth: {
		get: () => apiFetch<AuthResponse>('/api/auth'),
		save: (sessionId: string) =>
			apiFetch<{ success: boolean; user: UserInfo }>('/api/auth', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sessionId })
			}),
		clear: () =>
			apiFetch<{ success: boolean }>('/api/auth', { method: 'DELETE' })
	},

	fanclubs: {
		list: (refresh = false) =>
			apiFetch<{ fanclubs: Fanclub[] }>(
				`/api/fanclubs${refresh ? '?refresh=true' : ''}`
			),
		get: (id: string, page = 1) =>
			apiFetch<{ fanclub: Fanclub; posts: Post[]; page: number; hasMore: boolean }>(
				`/api/fanclubs/${id}?page=${page}`
			)
	},

	posts: {
		get: (id: string) => apiFetch<PostDetails>(`/api/posts/${id}`)
	},

	downloads: {
		create: (type: 'fanclub' | 'post', targetId: string) =>
			apiFetch<{ job: DownloadJob }>('/api/downloads', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ type, targetId })
			}),
		list: () => apiFetch<{ jobs: DownloadJob[] }>('/api/downloads'),
		get: (id: string) => apiFetch<{ job: DownloadJob }>(`/api/downloads/${id}`),
		cancel: (id: string) =>
			apiFetch<{ success: boolean }>(`/api/downloads/${id}`, { method: 'DELETE' })
	},

	settings: {
		get: () => apiFetch<Settings>('/api/settings'),
		update: (settings: Partial<Settings>) =>
			apiFetch<{ success: boolean }>('/api/settings', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(settings)
			})
	}
};
