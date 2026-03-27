import fs from 'node:fs';
import path from 'node:path';
import { URL } from 'node:url';
import { db } from '$lib/server/db';
import { posts, postContents, downloadedFiles, downloadJobs } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { FantiaClient } from '$lib/server/fantia/client';
import { getSessionId, getMaxConcurrency } from '$lib/server/settings';
import {
	ensureDir,
	sanitizeForPath,
	guessExtension,
	getPostDir,
	getContentDir,
	fileExists
} from './storage';
import { ProgressEmitter } from './types';
import type { DownloadJob, ProgressEvent, JobType, JobStatus } from './types';
import type { PostContent } from '$lib/server/fantia/types';
import { pickThumbUrl } from '$lib/server/fantia/types';

export class DownloadManager {
	private queue: Array<{
		jobId: string;
		execute: () => Promise<void>;
	}> = [];
	private active = new Map<string, AbortController>();
	private emitter = new ProgressEmitter();
	private concurrency = 3;

	get progressEmitter(): ProgressEmitter {
		return this.emitter;
	}

	async init(): Promise<void> {
		this.concurrency = await getMaxConcurrency();
	}

	async setConcurrency(n: number): Promise<void> {
		this.concurrency = n;
		this.processQueue();
	}

	onProgress(listener: (data: ProgressEvent) => void): void {
		this.emitter.on('progress', listener);
	}

	removeProgressListener(listener: (data: ProgressEvent) => void): void {
		this.emitter.off('progress', listener);
	}

	async createJob(type: JobType, targetId: string): Promise<DownloadJob> {
		const job: DownloadJob = {
			id: crypto.randomUUID(),
			type,
			targetId,
			status: 'pending',
			totalFiles: 0,
			completedFiles: 0,
			failedFiles: 0,
			error: null,
			createdAt: new Date(),
			updatedAt: new Date()
		};

		await db.insert(downloadJobs).values({
			id: job.id,
			type: job.type,
			targetId: job.targetId,
			status: job.status,
			totalFiles: 0,
			completedFiles: 0,
			failedFiles: 0,
			error: null,
			createdAt: job.createdAt,
			updatedAt: job.updatedAt
		});

		const abortController = new AbortController();
		this.active.set(job.id, abortController);

		this.queue.push({
			jobId: job.id,
			execute: () => this.executeJob(job, abortController.signal)
		});

		this.processQueue();
		return job;
	}

	private async processQueue(): Promise<void> {
		while (this.active.size < this.concurrency && this.queue.length > 0) {
			const item = this.queue.shift()!;
			item.execute().catch(() => {});
		}
	}

	private emit(job: DownloadJob, extra: Partial<ProgressEvent> = {}): void {
		this.emitter.emit('progress', {
			jobId: job.id,
			status: job.status,
			currentFile: '',
			progress:
				job.totalFiles > 0 ? Math.round((job.completedFiles / job.totalFiles) * 100) : 0,
			totalFiles: job.totalFiles,
			completedFiles: job.completedFiles,
			failedFiles: job.failedFiles,
			...extra
		});
	}

	private async updateJob(job: DownloadJob): Promise<void> {
		job.updatedAt = new Date();
		await db
			.update(downloadJobs)
			.set({
				status: job.status,
				totalFiles: job.totalFiles,
				completedFiles: job.completedFiles,
				failedFiles: job.failedFiles,
				error: job.error,
				updatedAt: job.updatedAt
			})
			.where(eq(downloadJobs.id, job.id));
		this.emit(job);
	}

	async cancelJob(jobId: string): Promise<boolean> {
		const ctrl = this.active.get(jobId);
		if (!ctrl) return false;
		ctrl.abort();

		await db
			.update(downloadJobs)
			.set({ status: 'cancelled', updatedAt: new Date() })
			.where(eq(downloadJobs.id, jobId));

		this.active.delete(jobId);
		return true;
	}

	private async executeJob(job: DownloadJob, signal: AbortSignal): Promise<void> {
		const sessionId = await getSessionId();
		if (!sessionId) {
			job.status = 'failed';
			job.error = 'No session ID configured';
			await this.updateJob(job);
			this.active.delete(job.id);
			this.processQueue();
			return;
		}

		const client = new FantiaClient(sessionId);
		job.status = 'running';
		await this.updateJob(job);

		try {
			if (signal.aborted) throw new Error('Cancelled');

			if (job.type === 'post') {
				await this.downloadPost(client, job, signal);
			} else if (job.type === 'fanclub') {
				await this.downloadFanclub(client, job, signal);
			}

			if (!signal.aborted) {
				job.status = 'completed';
				await this.updateJob(job);
			}
		} catch (err) {
			if (signal.aborted) {
				job.status = 'cancelled';
			} else {
				job.status = 'failed';
				job.error = err instanceof Error ? err.message : String(err);
			}
			await this.updateJob(job);
		} finally {
			this.active.delete(job.id);
			this.processQueue();
		}
	}

	private async downloadPost(
		client: FantiaClient,
		job: DownloadJob,
		signal: AbortSignal
	): Promise<void> {
		const postId = job.targetId;

		// Check if already downloaded
		const existingPost = await db.select().from(posts).where(eq(posts.id, postId)).get();
		if (existingPost?.downloadComplete) {
			this.emit(job, { message: 'Post already downloaded, skipping' });
			return;
		}

		const postJson = await client.getPostDetails(postId);
		if (!postJson) {
			job.status = 'failed';
			job.error = `Failed to fetch post ${postId}`;
			await this.updateJob(job);
			return;
		}
		const creatorName = postJson.fanclub.creator_name;
		const postDir = await getPostDir(creatorName, String(postJson.id));

		// Parse converted_at
		let convertedAt: number | null = null;
		if (postJson.converted_at) {
			convertedAt = new Date(postJson.converted_at).getTime();
		}

		// Check if post needs re-download
		if (existingPost?.downloadComplete && existingPost.convertedAt) {
			if (existingPost.convertedAt.getTime() !== convertedAt) {
				// Reset download_complete
				await db
					.update(posts)
					.set({ downloadComplete: false, convertedAt: convertedAt ? new Date(convertedAt) : null })
					.where(eq(posts.id, postId));
			} else {
				this.emit(job, { message: 'Post already up to date, skipping' });
				return;
			}
		}

		// Upsert post
		const postedAt = postJson.posted_at ? new Date(postJson.posted_at) : null;
		await db
			.insert(posts)
			.values({
				id: String(postJson.id),
				fanclubId: String(postJson.fanclub.id),
				title: postJson.title,
				comment: postJson.comment,
				thumbUrl: pickThumbUrl(postJson.thumb),
				postedAt,
				convertedAt: convertedAt ? new Date(convertedAt) : null,
				downloadComplete: false
			})
			.onConflictDoUpdate({
				target: posts.id,
				set: {
					title: postJson.title,
					comment: postJson.comment,
					thumbUrl: pickThumbUrl(postJson.thumb),
					postedAt,
					convertedAt: convertedAt ? new Date(convertedAt) : null
				}
			});

		// Collect unique titles
		const titles = this.collectPostTitles(postJson.post_contents);

		let totalFiles = 0;
		let completedFiles = 0;
		let failedFiles = 0;
		let successCount = 0;

		for (let i = 0; i < postJson.post_contents.length; i++) {
			if (signal.aborted) throw new Error('Cancelled');

			const content = postJson.post_contents[i];
			const contentTitle = titles[i];

			// Check if already downloaded
			const existingContent = await db
				.select()
				.from(postContents)
				.where(eq(postContents.id, String(content.id)))
				.get();
			if (existingContent) {
				successCount++;
				continue;
			}

			if (content.visible_status !== 'visible') {
				this.emit(job, { message: `Content ${content.id} not visible on current plan` });
				continue;
			}

			const result = await this.downloadPostContent(
				client,
				content,
				contentTitle,
				creatorName,
				String(postJson.id),
				postDir,
				signal,
				job
			);

			totalFiles += result.total;
			completedFiles += result.completed;
			failedFiles += result.failed;
			job.totalFiles = totalFiles;
			job.completedFiles = completedFiles;
			job.failedFiles = failedFiles;
			await this.updateJob(job);

			if (result.success) {
				successCount++;
				await db
					.insert(postContents)
					.values({
						id: String(content.id),
						postId: String(postJson.id),
						category: content.category,
						downloadUri: content.download_uri ?? null,
						filename: content.filename ?? null,
						downloadedAt: new Date()
					})
					.onConflictDoNothing();
			}
		}

		// Mark post complete if all contents succeeded
		if (successCount === postJson.post_contents.length) {
			await db
				.update(posts)
				.set({ downloadComplete: true })
				.where(eq(posts.id, String(postJson.id)));
		}
	}

	private async downloadFanclub(
		client: FantiaClient,
		job: DownloadJob,
		signal: AbortSignal
	): Promise<void> {
		const fanclubId = Number(job.targetId);

		// Fetch all post IDs
		const allPostIds: string[] = [];
		let page = 1;
		let hasMore = true;

		while (hasMore) {
			if (signal.aborted) throw new Error('Cancelled');
			const entries = await client.getFanclubPosts(fanclubId, page);
			if (entries.length === 0) {
				hasMore = false;
			} else {
				allPostIds.push(...entries.map((e) => e.postId));
				page++;
			}
		}

		job.totalFiles = allPostIds.length;
		await this.updateJob(job);

		for (const postId of allPostIds) {
			if (signal.aborted) throw new Error('Cancelled');

			this.emit(job, {
				message: `Downloading post ${postId} (${job.completedFiles + 1}/${allPostIds.length})`
			});

			try {
				await this.downloadPost(client, job, signal);
				job.completedFiles++;
			} catch {
				job.failedFiles++;
			}
			await this.updateJob(job);
		}
	}

	private collectPostTitles(
		contents: Array<{ title: string | null; parent_post?: { title: string }; id: number }>
	): string[] {
		const titles: string[] = [];
		for (const content of contents) {
			let title = content.title || content.parent_post?.title || String(content.id);
			if (!title) title = String(content.id);

			let counter = 2;
			let finalTitle = title;
			while (titles.includes(finalTitle)) {
				finalTitle = `${title}_${counter}`;
				counter++;
			}
			titles.push(finalTitle);
		}
		return titles;
	}

	private async downloadPostContent(
		client: FantiaClient,
		content: PostContent,
		contentTitle: string,
		creatorName: string,
		postId: string,
		postDir: string,
		signal: AbortSignal,
		job: DownloadJob
	): Promise<{ success: boolean; total: number; completed: number; failed: number }> {
		let total = 0;
		let completed = 0;
		let failed = 0;

		if (content.category === 'photo_gallery') {
			const photos = content.post_content_photos || [];
			const contentDir = await getContentDir(creatorName, postId, contentTitle);
			total = photos.length;

			for (let i = 0; i < photos.length; i++) {
				if (signal.aborted) throw new Error('Cancelled');
				const photoUrl = photos[i].url.original;

				try {
					const headRes = await client.headFile(photoUrl);
					const mimetype = headRes.headers.get('content-type') || '';
					const ext = guessExtension(mimetype, photoUrl);
					const filePath = path.join(contentDir, `${i}${ext}`);
					await this.performDownload(client, photoUrl, filePath, signal);
					completed++;
					job.completedFiles++;
				} catch {
					failed++;
					job.failedFiles++;
				}
			}
		} else if (content.category === 'file') {
			total = 1;
			const downloadUri = content.download_uri;
			if (!downloadUri) return { success: false, total: 0, completed: 0, failed: 0 };

			const downloadUrl = new URL(downloadUri, 'https://fantia.jp/posts').href;
			const serverFilename = path.basename(new URL(downloadUrl).pathname);
			const filePath = path.join(postDir, serverFilename);

			try {
				await this.performDownload(client, downloadUrl, filePath, signal);
				completed++;
			} catch {
				failed++;
			}
		} else if (content.category === 'blog') {
			const comment = content.comment;
			if (!comment) return { success: true, total: 0, completed: 0, failed: 0 };

			try {
				const blogJson = JSON.parse(comment);
				const ops = blogJson.ops || [];
				const contentDir = await getContentDir(creatorName, postId, contentTitle);
				let photoCounter = 0;
				const imageOps = ops.filter(
					(op: any) =>
						typeof op.insert === 'object' && op.insert?.fantiaImage?.original_url
				);
				total = imageOps.length;

				for (const op of imageOps) {
					if (signal.aborted) throw new Error('Cancelled');
					const imageUrl = new URL(op.insert.fantiaImage.original_url, 'https://fantia.jp/')
						.href;

					try {
						const headRes = await client.headFile(imageUrl);
						const mimetype = headRes.headers.get('content-type') || '';
						const ext = guessExtension(mimetype, imageUrl);
						const filePath = path.join(contentDir, `${photoCounter}${ext}`);
						await this.performDownload(client, imageUrl, filePath, signal);
						completed++;
					} catch {
						failed++;
					}
					photoCounter++;
				}
			} catch {
				return { success: false, total, completed, failed };
			}
		} else if (content.category === 'embed') {
			// Skip embeds - external links only
			return { success: true, total: 0, completed: 0, failed: 0 };
		}

		return { success: failed === 0, total, completed, failed };
	}

	private async performDownload(
		client: FantiaClient,
		url: string,
		filePath: string,
		signal: AbortSignal
	): Promise<void> {
		// Check URL in DB
		const urlPath = decodeURIComponent(url.split('?')[0]);
		const existing = await db
			.select()
			.from(downloadedFiles)
			.where(eq(downloadedFiles.url, urlPath))
			.get();
		if (existing) return;

		if (signal.aborted) throw new Error('Cancelled');

		const res = await client.downloadFile(url);
		if (res.status === 404) throw new Error('404');
		if (!res.ok) throw new Error(`HTTP ${res.status}`);

		// Handle redirect - update urlPath
		const finalUrl = res.url || url;
		const finalUrlPath = decodeURIComponent(finalUrl.split('?')[0]);

		const contentLength = parseInt(res.headers.get('content-length') || '0', 10);

		// Check if file exists with correct size
		if (contentLength > 0 && (await fileExists(filePath, contentLength))) {
			await this.trackDownload(finalUrlPath, filePath, contentLength);
			return;
		}

		await ensureDir(path.dirname(filePath));

		const partPath = `${filePath}.part`;
		const fileStream = fs.createWriteStream(partPath);

		if (res.body) {
			const reader = res.body.getReader();

			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					if (signal.aborted) {
						reader.cancel();
						fileStream.close();
						try {
							await fs.promises.unlink(partPath);
						} catch {}
						throw new Error('Cancelled');
					}
					fileStream.write(Buffer.from(value));
				}
			} finally {
				fileStream.close();
			}
		}

		// Verify size
		const stat = await fs.promises.stat(partPath);
		if (contentLength > 0 && stat.size !== contentLength) {
			await fs.promises.unlink(partPath);
			throw new Error(`Size mismatch: expected ${contentLength}, got ${stat.size}`);
		}

		// Atomic rename
		if (await fileExists(filePath)) {
			await fs.promises.unlink(filePath);
		}
		await fs.promises.rename(partPath, filePath);

		// Set modification time
		const lastModified = res.headers.get('last-modified');
		if (lastModified) {
			const modTime = new Date(lastModified).getTime();
			if (!isNaN(modTime)) {
				await fs.promises.utimes(filePath, Date.now() / 1000, modTime / 1000);
			}
		}

		await this.trackDownload(finalUrlPath, filePath, stat.size);
	}

	private async trackDownload(url: string, localPath: string, fileSize: number): Promise<void> {
		await db
			.insert(downloadedFiles)
			.values({ url, localPath, fileSize })
			.onConflictDoNothing();
	}
}
