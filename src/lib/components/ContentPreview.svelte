<script lang="ts">
	import type { PostContent } from '$lib/api';
	import { proxyUrl } from '$lib/api';

	let { content }: { content: PostContent } = $props();

	function extractBlogImages(comment: string): string[] {
		try {
			const blogJson = JSON.parse(comment);
			const ops = blogJson.ops || [];
			return ops
				.filter((op: any) => typeof op.insert === 'object' && op.insert?.fantiaImage?.original_url)
				.map((op: any) => {
					try {
						return new URL(op.insert.fantiaImage.original_url, 'https://fantia.jp/').href;
					} catch {
						return '';
					}
				})
				.filter(Boolean);
		} catch {
			return [];
		}
	}

	let blogImages = $derived(
		content.category === 'blog' && content.comment ? extractBlogImages(content.comment) : []
	);
</script>

<div class="bg-gray-750 rounded-lg border border-gray-700 p-4">
	<div class="flex items-center justify-between mb-3">
		<div class="flex items-center space-x-2">
			<span class="text-xs px-2 py-0.5 rounded bg-gray-600 text-gray-300 uppercase">{content.category}</span>
			{#if content.downloaded}
				<span class="text-xs px-2 py-0.5 rounded bg-green-900 text-green-300">Downloaded</span>
			{/if}
		</div>
		{#if content.visible_status !== 'visible'}
			<span class="text-xs text-yellow-500">Not on current plan</span>
		{/if}
	</div>

	{#if content.title}
		<h4 class="text-white text-sm font-medium mb-2">{content.title}</h4>
	{/if}

	{#if content.category === 'photo_gallery' && content.post_content_photos?.length}
		<div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1">
			{#each content.post_content_photos as photo, i (photo.url.original)}
				<img
					src={proxyUrl(photo.url.original)}
					alt="Photo {i + 1}"
					class="w-full aspect-square object-cover rounded cursor-pointer hover:opacity-80 transition-opacity"
					loading="lazy"
				/>
			{/each}
		</div>
	{:else if content.category === 'file'}
		<div class="flex items-center space-x-2 text-gray-300 text-sm">
			<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
			</svg>
			<span>{content.filename || 'File download'}</span>
		</div>
	{:else if content.category === 'embed' && content.embed_url}
		<div class="text-gray-400 text-sm">
			<span class="mr-1">External link:</span>
			<a href={content.embed_url} target="_blank" rel="noopener" class="text-indigo-400 hover:underline">
				{content.embed_url}
			</a>
		</div>
	{:else if content.category === 'blog' && blogImages.length > 0}
		<div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1">
			{#each blogImages as imgUrl, i (imgUrl)}
				<img
					src={proxyUrl(imgUrl)}
					alt="Blog image {i + 1}"
					class="w-full aspect-square object-cover rounded cursor-pointer hover:opacity-80 transition-opacity"
					loading="lazy"
				/>
			{/each}
		</div>
	{/if}
</div>
