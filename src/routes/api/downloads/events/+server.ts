import type { RequestHandler } from './$types';
import { getDownloadManager } from '$lib/server/instance';
import { getSessionId } from '$lib/server/settings';

export const GET: RequestHandler = async ({ request }) => {
	const sessionId = await getSessionId();
	if (!sessionId) {
		return new Response('Not authenticated', { status: 401 });
	}

	const manager = await getDownloadManager();

	const stream = new ReadableStream({
		start(controller) {
			const encoder = new TextEncoder();

			const sendEvent = (data: any) => {
				controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
			};

			manager.onProgress(sendEvent);

			// Send keepalive every 30s
			const keepalive = setInterval(() => {
				try {
					controller.enqueue(encoder.encode(': keepalive\n\n'));
				} catch {
					clearInterval(keepalive);
				}
			}, 30000);

			// Clean up on close
			request.signal.addEventListener('abort', () => {
				clearInterval(keepalive);
				manager.removeProgressListener(sendEvent);
				try {
					controller.close();
				} catch {}
			});
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive'
		}
	});
};
