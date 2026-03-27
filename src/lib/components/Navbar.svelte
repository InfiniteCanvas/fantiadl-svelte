<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import { proxyUrl } from '$lib/api';

	let mobileMenuOpen = $state(false);

	function toggleMenu() {
		mobileMenuOpen = !mobileMenuOpen;
	}
</script>

<nav class="bg-gray-800 border-b border-gray-700">
	<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
		<div class="flex items-center justify-between h-16">
			<div class="flex items-center space-x-8">
				<a href="/" class="text-white font-bold text-xl">fantiadl</a>
				<div class="hidden md:flex space-x-4">
					<a href="/" class="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium">Dashboard</a>
					<a href="/downloads" class="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium">Downloads</a>
					<a href="/settings" class="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium">Settings</a>
				</div>
			</div>
			<div class="hidden md:flex items-center space-x-4">
				{#if store.authenticated && store.currentUser}
					<span class="text-gray-300 text-sm">{store.currentUser.name}</span>
					{#if store.currentUser.icon?.original}
						<img src={proxyUrl(store.currentUser.icon.original)} alt={store.currentUser.name} class="w-8 h-8 rounded-full" />
					{/if}
				{:else}
					<a href="/settings" class="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm">Sign In</a>
				{/if}
			</div>
			<!-- Mobile menu button -->
			<button onclick={toggleMenu} aria-label="Toggle menu" class="md:hidden text-gray-300 hover:text-white">
				<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
				</svg>
			</button>
		</div>
	</div>
	{#if mobileMenuOpen}
		<div class="md:hidden border-t border-gray-700">
			<div class="px-4 py-3 space-y-2">
				<a href="/" onclick={toggleMenu} class="block text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm">Dashboard</a>
				<a href="/downloads" onclick={toggleMenu} class="block text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm">Downloads</a>
				<a href="/settings" onclick={toggleMenu} class="block text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm">Settings</a>
				{#if store.authenticated && store.currentUser}
					<span class="block text-gray-400 px-3 py-2 text-sm">{store.currentUser.name}</span>
				{/if}
			</div>
		</div>
	{/if}
</nav>
