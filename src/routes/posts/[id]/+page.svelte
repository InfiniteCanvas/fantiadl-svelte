<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, type PostDetails } from '$lib/api';
	import { addToast } from '$lib/stores.svelte';
	import ContentPreview from '$lib/components/ContentPreview.svelte';
	import DownloadButton from '$lib/components/DownloadButton.svelte';

	let postDetails = $state<PostDetails | null>(null);
	let loading = $state(true);

	function escapeHtml(text: string): string {
		return text
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/\n/g, '<br>');
	}

	async function loadPost() {
		loading = true;
		try {
			const res = await api.posts.get(page.params.id!);
			postDetails = res;
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadPost();
	});
</script>

<div>
	{#if loading}
		<div class="text-center py-12 text-gray-400">Loading post...</div>
	{:else if postDetails}
		<div class="mb-6">
			{#if postDetails.post.fanclub}
				<a href="/fanclubs/{postDetails.post.fanclub.id}" class="text-indigo-400 hover:text-indigo-300 text-sm">
					&larr; Back to {postDetails.post.fanclub.name}
				</a>
			{:else}
				<a href="/" class="text-indigo-400 hover:text-indigo-300 text-sm">&larr; Back to Dashboard</a>
			{/if}
		</div>

		<div class="flex items-start justify-between mb-6">
			<div>
				<h1 class="text-2xl font-bold text-white">{postDetails.post.title}</h1>
				<div class="text-gray-400 text-sm mt-1">
					{#if postDetails.post.fanclub}
						by {postDetails.post.fanclub.creator_name}
					{/if}
					{#if postDetails.post.posted_at}
						&middot; {new Date(postDetails.post.posted_at).toLocaleDateString()}
					{/if}
				</div>
			</div>
			<DownloadButton type="post" targetId={String(postDetails.post.id)} label="Download Post" />
		</div>

		{#if postDetails.post.comment}
			<div class="bg-gray-800 rounded-lg border border-gray-700 p-4 mb-6 prose prose-invert max-w-none">
				{@html escapeHtml(postDetails.post.comment)}
			</div>
		{/if}

		<div class="space-y-4">
			{#each postDetails.post.post_contents as content (content.id)}
				<ContentPreview {content} />
			{/each}
		</div>
	{/if}
</div>
