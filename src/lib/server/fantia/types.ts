export interface UserInfo {
	id: number;
	icon: { original: string } | null;
	name: string;
	screen_name: string;
}

export interface FanclubDetails {
	id: number;
	creator_name: string;
	name: string;
	description: string;
	cover: { original: string } | null;
	icon: { original: string } | null;
	background: string | null;
	post_count: number;
	plan?: {
		price: number;
		currency_code: string;
	};
}

export interface PostPhoto {
	url: { original: string };
}

export interface PostContent {
	id: number;
	title: string | null;
	comment: string | null;
	category: 'photo_gallery' | 'file' | 'embed' | 'blog';
	visible_status: string;
	post_content_photos?: PostPhoto[];
	download_uri?: string;
	filename?: string;
	embed_url?: string;
	parent_post: {
		id: number;
		title: string;
		url: string;
	};
	foreign_plan_price: number;
	currency_code: string;
}

export interface FantiaImage {
	thumb: string;
	thumb_webp: string | null;
	medium: string;
	medium_webp: string | null;
	large: string;
	main: string;
	main_webp: string | null;
	original: string;
	micro: string;
}

export function pickThumbUrl(thumb: FantiaImage | null | undefined): string | null {
	if (!thumb) return null;
	return thumb.medium_webp ?? thumb.medium ?? thumb.original;
}

export interface PostDetails {
	id: number;
	title: string;
	comment: string | null;
	thumb: FantiaImage | null;
	thumb_micro: string | null;
	posted_at: string;
	converted_at: string | null;
	fanclub: {
		id: number;
		creator_name: string;
		name: string;
	};
	post_contents: PostContent[];
}

export interface TimelinePost {
	id: number;
	title: string;
	thumb: FantiaImage | null;
	posted_at: string;
	fanclub: {
		id: number;
		creator_name: string;
		name: string;
	};
}

export interface TimelinePage {
	posts: TimelinePost[];
	has_next: boolean;
}

export interface FanclubPostEntry {
	postId: string;
	date: Date;
}

export interface DownloadProgress {
	jobId: string;
	status: string;
	currentFile: string;
	progress: number;
	totalFiles: number;
	completedFiles: number;
	failedFiles: number;
}
