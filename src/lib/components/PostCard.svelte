<script lang="ts">
	import type { Post } from '$lib/api';
	import { proxyUrl } from '$lib/api';

	let { post }: { post: Post } = $props();
</script>

<a
	href="/posts/{post.id}"
	class="block bg-gray-800 rounded-lg border border-gray-700 overflow-hidden hover:border-gray-500 transition-colors"
>
	{#if post.thumbUrl}
		<div class="aspect-video overflow-hidden bg-gray-700">
			<img src={proxyUrl(post.thumbUrl)} alt={post.title} class="w-full h-full object-cover" loading="lazy" />
		</div>
	{:else}
		<div class="aspect-video bg-gray-700 flex items-center justify-center text-gray-500">
			No thumbnail
		</div>
	{/if}
	<div class="p-3">
		<h4 class="text-white text-sm font-medium truncate">{post.title}</h4>
		<div class="flex items-center justify-between mt-1">
			<span class="text-gray-500 text-xs">
				{post.postedAt ? new Date(post.postedAt).toLocaleDateString() : ''}
			</span>
			{#if post.downloadComplete}
				<span class="text-green-400 text-xs">Downloaded</span>
			{/if}
		</div>
	</div>
</a>
