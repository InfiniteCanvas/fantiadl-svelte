<script lang="ts">
	import { api, type DownloadJob } from '$lib/api';
	import { store, loadDownloadJobs, addToast } from '$lib/stores.svelte';
	import DownloadJobCard from '$lib/components/DownloadJobCard.svelte';
	import { onMount } from 'svelte';

	let activeTab = $state<'active' | 'history'>('active');

	let activeJobs = $derived(
		Array.from(store.downloadJobs.values()).filter(
			(j) => j.status === 'pending' || j.status === 'running'
		)
	);

	let historyJobs = $derived(
		Array.from(store.downloadJobs.values())
			.filter((j) => j.status !== 'pending' && j.status !== 'running')
			.reverse()
	);

	onMount(async () => {
		await loadDownloadJobs();
	});
</script>

<div>
	<h1 class="text-2xl font-bold text-white mb-6">Downloads</h1>

	<div class="flex space-x-4 mb-6 border-b border-gray-700">
		<button
			onclick={() => (activeTab = 'active')}
			class="pb-2 text-sm font-medium transition-colors {activeTab === 'active'
				? 'text-indigo-400 border-b-2 border-indigo-400'
				: 'text-gray-400 hover:text-gray-300'}"
		>
			Active ({activeJobs.length})
		</button>
		<button
			onclick={() => (activeTab = 'history')}
			class="pb-2 text-sm font-medium transition-colors {activeTab === 'history'
				? 'text-indigo-400 border-b-2 border-indigo-400'
				: 'text-gray-400 hover:text-gray-300'}"
		>
			History ({historyJobs.length})
		</button>
	</div>

	{#if activeTab === 'active'}
		{#if activeJobs.length === 0}
			<div class="text-center py-12 text-gray-400">No active downloads</div>
		{:else}
			<div class="space-y-3">
				{#each activeJobs as job (job.id)}
					<DownloadJobCard {job} />
				{/each}
			</div>
		{/if}
	{:else}
		{#if historyJobs.length === 0}
			<div class="text-center py-12 text-gray-400">No download history</div>
		{:else}
			<div class="space-y-3">
				{#each historyJobs as job (job.id)}
					<DownloadJobCard {job} />
				{/each}
			</div>
		{/if}
	{/if}
</div>
