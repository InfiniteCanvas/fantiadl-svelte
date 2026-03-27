<script lang="ts">
	import { api, proxyUrl } from '$lib/api';
	import { onMount } from 'svelte';
	import { store, addToast } from '$lib/stores.svelte';

	let sessionId = $state('');
	let showSession = $state(false);
	let validating = $state(false);
	let savingSettings = $state(false);
	let downloadPath = $state('./downloads');
	let maxConcurrency = $state(3);

	async function loadSettings() {
		try {
			const res = await api.settings.get();
			downloadPath = res.downloadPath;
			maxConcurrency = res.maxConcurrency;
		} catch {}
	}

	async function validateAndSave() {
		if (!sessionId.trim()) {
			addToast('Please enter a session ID', 'error');
			return;
		}

		validating = true;
		try {
			const res = await api.auth.save(sessionId.trim());
			store.currentUser = res.user;
			store.authenticated = true;
			addToast(`Signed in as ${res.user.name}`, 'success');
		} catch (e: any) {
			addToast(e.message || 'Invalid session ID', 'error');
		} finally {
			validating = false;
		}
	}

	async function signOut() {
		try {
			await api.auth.clear();
			store.currentUser = null;
			store.authenticated = false;
			sessionId = '';
			addToast('Signed out', 'info');
		} catch (e: any) {
			addToast(e.message, 'error');
		}
	}

	async function saveSettings() {
		savingSettings = true;
		try {
			await api.settings.update({ downloadPath, maxConcurrency });
			addToast('Settings saved', 'success');
		} catch (e: any) {
			addToast(e.message, 'error');
		} finally {
			savingSettings = false;
		}
	}

	onMount(() => {
		loadSettings();
	});
</script>

<div class="max-w-2xl">
	<h1 class="text-2xl font-bold text-white mb-6">Settings</h1>

	<!-- Authentication -->
	<section class="bg-gray-800 rounded-lg border border-gray-700 p-6 mb-6">
		<h2 class="text-lg font-semibold text-white mb-4">Authentication</h2>

		{#if store.authenticated && store.currentUser}
			<div class="flex items-center space-x-3 mb-4">
				{#if store.currentUser.icon?.original}
					<img src={proxyUrl(store.currentUser.icon.original)} alt={store.currentUser.name} class="w-12 h-12 rounded-full" />
				{/if}
				<div>
					<p class="text-white font-medium">{store.currentUser.name}</p>
					<p class="text-gray-400 text-sm">@{store.currentUser.screen_name}</p>
				</div>
			</div>
			<button
				onclick={signOut}
				class="bg-red-600 hover:bg-red-700 text-white text-sm py-2 px-4 rounded-lg transition-colors"
			>
				Sign Out
			</button>
		{:else}
			<p class="text-gray-400 text-sm mb-3">
				Paste your <code class="bg-gray-700 px-1 rounded">_session_id</code> cookie from fantia.jp to authenticate.
			</p>
			<div class="flex space-x-2 mb-3">
				<div class="flex-1 relative">
					<input
						type={showSession ? 'text' : 'password'}
						bind:value={sessionId}
						placeholder="_session_id cookie value"
						class="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
					/>
					<button
						type="button"
						onclick={() => (showSession = !showSession)}
						class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300 text-xs"
					>
						{showSession ? 'Hide' : 'Show'}
					</button>
				</div>
				<button
					onclick={validateAndSave}
					disabled={validating || !sessionId.trim()}
					class="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-sm py-2 px-4 rounded-lg transition-colors"
				>
					{validating ? 'Validating...' : 'Validate & Save'}
				</button>
			</div>
			<p class="text-gray-500 text-xs">
				To get your session ID: log in to fantia.jp, open DevTools (F12), go to Application &gt; Cookies, and copy the <code class="bg-gray-700 px-1 rounded">_session_id</code> value.
			</p>
		{/if}
	</section>

	<!-- Download Settings -->
	<section class="bg-gray-800 rounded-lg border border-gray-700 p-6 mb-6">
		<h2 class="text-lg font-semibold text-white mb-4">Download Settings</h2>

		<div class="space-y-4">
			<div>
				<label for="downloadPath" class="block text-sm font-medium text-gray-300 mb-1">
					Download Path
				</label>
				<input
					id="downloadPath"
					type="text"
					bind:value={downloadPath}
					class="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
				/>
				<p class="text-gray-500 text-xs mt-1">
					Relative to the server directory. Files will be organized as: <code class="bg-gray-700 px-1 rounded">{downloadPath}/creator/postId/</code>
				</p>
			</div>

			<div>
				<label for="maxConcurrency" class="block text-sm font-medium text-gray-300 mb-1">
					Max Concurrent Downloads: {maxConcurrency}
				</label>
				<input
					id="maxConcurrency"
					type="range"
					bind:value={maxConcurrency}
					min="1"
					max="10"
					class="w-full"
				/>
				<div class="flex justify-between text-xs text-gray-500">
					<span>1</span>
					<span>10</span>
				</div>
			</div>

			<button
				onclick={saveSettings}
				disabled={savingSettings}
				class="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-sm py-2 px-4 rounded-lg transition-colors"
			>
				{savingSettings ? 'Saving...' : 'Save Settings'}
			</button>
		</div>
	</section>
</div>
