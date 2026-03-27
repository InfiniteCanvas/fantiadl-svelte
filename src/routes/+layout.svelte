<script lang="ts">
	import './layout.css';
	import Navbar from '$lib/components/Navbar.svelte';
	import { store, checkAuth, updateJobProgress, removeToast } from '$lib/stores.svelte';
	import { onMount } from 'svelte';

	let { children } = $props();

	onMount(() => {
		checkAuth();

		// Connect to SSE for download progress
		const eventSource = new EventSource('/api/downloads/events');
		eventSource.onmessage = (event) => {
			try {
				const data = JSON.parse(event.data);
				updateJobProgress(data);
			} catch {}
		};
		eventSource.onerror = () => {
			// Reconnect handled by EventSource automatically
		};

		return () => {
			eventSource.close();
		};
	});
</script>

<svelte:head>
	<title>fantiadl</title>
</svelte:head>

<div class="min-h-screen bg-gray-900 text-gray-100">
	<Navbar />
	<main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
		{@render children()}
	</main>

	<!-- Toast notifications -->
	<div class="fixed bottom-4 right-4 space-y-2 z-50">
		{#each store.toasts as toast (toast.id)}
			<div
				class="px-4 py-3 rounded-lg shadow-lg text-sm text-white animate-in flex items-center justify-between space-x-3
					{toast.type === 'success' ? 'bg-green-600' : toast.type === 'error' ? 'bg-red-600' : 'bg-gray-600'}"
			>
				<span>{toast.message}</span>
				<button onclick={() => removeToast(toast.id)} aria-label="Dismiss notification" class="hover:opacity-75">
					<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>
		{/each}
	</div>
</div>
