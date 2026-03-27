<script lang="ts">
	import { api, type Fanclub } from '$lib/api';
	import { store, addToast } from '$lib/stores.svelte';
	import FanclubCard from '$lib/components/FanclubCard.svelte';
	import DownloadButton from '$lib/components/DownloadButton.svelte';

	let fanclubs = $state<Fanclub[]>([]);
	let loading = $state(false);
	let refreshing = $state(false);

	async function loadFanclubs() {
		loading = true;
		try {
			const res = await api.fanclubs.list();
			fanclubs = res.fanclubs;
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			loading = false;
		}
	}

	async function refreshFanclubs() {
		refreshing = true;
		try {
			const res = await api.fanclubs.list(true);
			fanclubs = res.fanclubs;
			addToast('Fanclubs refreshed', 'success');
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			refreshing = false;
		}
	}

	$effect(() => {
		if (store.authenticated) {
			loadFanclubs();
		}
	});
</script>

<div>
	<div class="flex items-center justify-between mb-6">
		<div>
			<h1 class="text-2xl font-bold text-white">Dashboard</h1>
			<p class="text-gray-400 mt-1">Your followed fanclubs</p>
		</div>
		<div class="flex space-x-2">
			<button
				onclick={refreshFanclubs}
				disabled={refreshing || loading}
				class="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-gray-300 text-sm py-2 px-4 rounded-lg transition-colors"
			>
				{refreshing ? 'Refreshing...' : 'Refresh'}
			</button>
			{#if fanclubs.length > 0}
				<DownloadButton type="fanclub" targetId="all" label="Download All Fanclubs" />
			{/if}
		</div>
	</div>

	{#if loading}
		<div class="text-center py-12 text-gray-400">Loading fanclubs...</div>
	{:else if !store.authenticated}
		<div class="text-center py-12">
			<p class="text-gray-400 mb-4">Sign in to view your fanclubs</p>
			<a href="/settings" class="text-indigo-400 hover:text-indigo-300">Go to Settings</a>
		</div>
	{:else if fanclubs.length === 0}
		<div class="text-center py-12 text-gray-400">No fanclubs found</div>
	{:else}
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
			{#each fanclubs as fanclub (fanclub.id)}
				<FanclubCard {fanclub} />
			{/each}
		</div>
	{/if}
</div>
