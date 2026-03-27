<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, type Fanclub, type Post, proxyUrl } from '$lib/api';
	import { addToast } from '$lib/stores.svelte';
	import PostCard from '$lib/components/PostCard.svelte';
	import DownloadButton from '$lib/components/DownloadButton.svelte';

	let fanclub = $state<Fanclub | null>(null);
	let posts = $state<Post[]>([]);
	let currentPage = $state(1);
	let hasMore = $state(false);
	let loading = $state(true);
	let loadingMore = $state(false);

	async function loadPosts(pageNum: number = 1) {
		if (pageNum === 1) {
			loading = true;
		} else {
			loadingMore = true;
		}

		try {
			const res = await api.fanclubs.get(page.params.id!, pageNum);
			fanclub = res.fanclub;
			if (pageNum === 1) {
				posts = res.posts;
			} else {
				posts = [...posts, ...res.posts];
			}
			currentPage = res.page;
			hasMore = res.hasMore;
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			loading = false;
			loadingMore = false;
		}
	}

	async function loadMore() {
		await loadPosts(currentPage + 1);
	}

	onMount(() => {
		loadPosts(1);
	});
</script>

<div>
	{#if loading}
		<div class="text-center py-12 text-gray-400">Loading...</div>
	{:else if fanclub}
		<div class="mb-6">
			<a href="/" class="text-indigo-400 hover:text-indigo-300 text-sm">&larr; Back to Dashboard</a>
		</div>

		<div class="flex items-center space-x-4 mb-6">
			{#if fanclub.iconUrl}
				<img src={proxyUrl(fanclub.iconUrl)} alt={fanclub.fanclubName} class="w-16 h-16 rounded-full object-cover" />
			{/if}
			<div class="flex-1">
				<h1 class="text-2xl font-bold text-white">{fanclub.fanclubName}</h1>
				<p class="text-gray-400">by {fanclub.creatorName}</p>
				{#if fanclub.postCount !== null}
					<p class="text-gray-500 text-sm">{fanclub.postCount} posts</p>
				{/if}
			</div>
			<DownloadButton type="fanclub" targetId={fanclub.id} label="Download All Posts" />
		</div>

		{#if fanclub.description}
			<p class="text-gray-300 text-sm mb-6">{fanclub.description}</p>
		{/if}

		{#if posts.length === 0}
			<div class="text-center py-12 text-gray-400">No posts found</div>
		{:else}
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
				{#each posts as post (post.id)}
					<PostCard {post} />
				{/each}
			</div>

			{#if hasMore}
				<div class="text-center mt-6">
					<button
						onclick={loadMore}
						disabled={loadingMore}
						class="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-gray-300 text-sm py-2 px-6 rounded-lg transition-colors"
					>
						{loadingMore ? 'Loading...' : 'Load More'}
					</button>
				</div>
			{/if}
		{/if}
	{/if}
</div>
