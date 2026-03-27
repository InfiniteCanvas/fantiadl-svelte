import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

export const fanclubs = sqliteTable('fanclubs', {
	id: text('id').primaryKey(),
	creatorName: text('creator_name').notNull(),
	fanclubName: text('fanclub_name').notNull(),
	description: text('description'),
	iconUrl: text('icon_url'),
	coverUrl: text('cover_url'),
	postCount: integer('post_count'),
	hasPaidPlan: integer('has_paid_plan', { mode: 'boolean' }).default(false),
	lastSyncedAt: integer('last_synced_at', { mode: 'timestamp' })
});

export const posts = sqliteTable('posts', {
	id: text('id').primaryKey(),
	fanclubId: text('fanclub_id').notNull().references(() => fanclubs.id),
	title: text('title').notNull(),
	comment: text('comment'),
	thumbUrl: text('thumb_url'),
	postedAt: integer('posted_at', { mode: 'timestamp' }),
	convertedAt: integer('converted_at', { mode: 'timestamp' }),
	downloadComplete: integer('download_complete', { mode: 'boolean' }).default(false)
});

export const postContents = sqliteTable('post_contents', {
	id: text('id').primaryKey(),
	postId: text('post_id').notNull().references(() => posts.id),
	category: text('category').notNull(),
	downloadUri: text('download_uri'),
	filename: text('filename'),
	downloadedAt: integer('downloaded_at', { mode: 'timestamp' })
});

export const downloadedFiles = sqliteTable('downloaded_files', {
	url: text('url').primaryKey(),
	localPath: text('local_path').notNull(),
	fileSize: integer('file_size')
});

export const downloadJobs = sqliteTable('download_jobs', {
	id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
	type: text('type').notNull(),
	targetId: text('target_id').notNull(),
	status: text('status').notNull().default('pending'),
	totalFiles: integer('total_files').default(0),
	completedFiles: integer('completed_files').default(0),
	failedFiles: integer('failed_files').default(0),
	error: text('error'),
	createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
	updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
});
