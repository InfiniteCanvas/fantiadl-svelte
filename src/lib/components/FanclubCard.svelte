<script lang="ts">
	import type { Fanclub } from '$lib/api';
	import { api, proxyUrl } from '$lib/api';
	import { addToast } from '$lib/stores.svelte';

	let { fanclub }: { fanclub: Fanclub } = $props();

	let loading = $state(false);

	async function downloadAll() {
		loading = true;
		try {
			await api.downloads.create('fanclub', fanclub.id);
			addToast(`Started downloading fanclub: ${fanclub.fanclubName}`, 'success');
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			loading = false;
		}
	}
</script>

<a
	href="/fanclubs/{fanclub.id}"
	class="block bg-gray-800 rounded-lg border border-gray-700 overflow-hidden hover:border-gray-500 transition-colors"
>
	<div class="flex items-start p-4">
		{#if fanclub.iconUrl}
			<img src={proxyUrl(fanclub.iconUrl)} alt={fanclub.fanclubName} class="w-16 h-16 rounded-full object-cover mr-4 flex-shrink-0" />
		{:else}
			<div class="w-16 h-16 rounded-full bg-gray-600 mr-4 flex-shrink-0 flex items-center justify-center text-gray-300 text-xl">
				{fanclub.creatorName.charAt(0).toUpperCase()}
			</div>
		{/if}
		<div class="flex-1 min-w-0">
			<h3 class="text-white font-semibold truncate">{fanclub.fanclubName}</h3>
			<p class="text-gray-400 text-sm truncate">by {fanclub.creatorName}</p>
			{#if fanclub.postCount !== null}
				<p class="text-gray-500 text-xs mt-1">{fanclub.postCount} posts</p>
			{/if}
		</div>
	</div>
	<div class="px-4 pb-3">
		<button
			onclick={(e) => { e.preventDefault(); downloadAll(); }}
			disabled={loading}
			class="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-sm py-1.5 px-3 rounded transition-colors"
		>
			{#if loading}
				Downloading...
			{:else}
				Download All
			{/if}
		</button>
	</div>
</a>
