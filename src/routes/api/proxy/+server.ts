import { getSessionId } from '$lib/server/settings';

const ALLOWED_HOSTS = ['fantia.jp', 'c.fantia.jp'];

export async function GET({ url }) {
	const targetUrl = url.searchParams.get('url');

	if (!targetUrl) {
		return new Response('Missing url parameter', { status: 400 });
	}

	let parsed: URL;
	try {
		parsed = new URL(targetUrl);
	} catch {
		return new Response('Invalid url', { status: 400 });
	}

	if (!ALLOWED_HOSTS.includes(parsed.hostname)) {
		return new Response('Domain not allowed', { status: 403 });
	}

	const sessionId = await getSessionId();
	if (!sessionId) {
		return new Response('Not authenticated', { status: 401 });
	}

	const res = await fetch(targetUrl, {
		headers: {
			Cookie: `_session_id=${sessionId}`,
			'User-Agent': 'fantiadl-web/1.0'
		},
		redirect: 'follow'
	});

	if (!res.ok) {
		return new Response(`Upstream error: ${res.status}`, { status: res.status });
	}

	const contentType = res.headers.get('content-type') || 'application/octet-stream';
	const body = res.body;

	return new Response(body, {
		status: 200,
		headers: {
			'Content-Type': contentType,
			'Cache-Control': 'public, max-age=86400',
			'X-Content-Type-Options': 'nosniff'
		}
	});
}
