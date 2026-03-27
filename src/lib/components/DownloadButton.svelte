<script lang="ts">
	import { api } from '$lib/api';
	import { addToast } from '$lib/stores.svelte';

	let { type, targetId, label = 'Download' }: { type: 'fanclub' | 'post'; targetId: string; label?: string } = $props();

	let loading = $state(false);

	async function startDownload() {
		loading = true;
		try {
			await api.downloads.create(type, targetId);
			addToast(`${label} started`, 'success');
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			loading = false;
		}
	}
</script>

<button
	onclick={startDownload}
	disabled={loading}
	class="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-sm font-medium py-2 px-4 rounded-lg transition-colors inline-flex items-center space-x-2"
>
	{#if loading}
		<svg class="animate-spin h-4 w-4" viewBox="0 0 24 24">
			<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none" />
			<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
		</svg>
		<span>Starting...</span>
	{:else}
		<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
			<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
		</svg>
		<span>{label}</span>
	{/if}
</button>
