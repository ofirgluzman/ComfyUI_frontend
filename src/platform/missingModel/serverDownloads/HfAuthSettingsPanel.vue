<template>
  <div class="flex flex-col gap-4 p-4">
    <div>
      <h2 class="text-base font-semibold">HuggingFace</h2>
      <p class="mt-1 text-sm text-muted-foreground">
        Sign in with HuggingFace to let ComfyUI download gated model
        files (license-protected weights) on your behalf.
      </p>
    </div>

    <div
      class="flex flex-col gap-2 rounded-lg border border-interface-stroke p-3"
    >
      <div class="flex items-center gap-2">
        <i
          aria-hidden="true"
          :class="
            status.token_available
              ? 'icon-[lucide--check-circle-2] size-4 shrink-0 text-success-background'
              : 'icon-[lucide--circle] size-4 shrink-0 text-muted-foreground'
          "
        />
        <span class="text-sm font-medium">
          {{ status.token_available ? 'Logged in' : 'Not logged in' }}
        </span>
        <span
          v-if="status.token_available && status.username"
          class="text-xs text-muted-foreground"
        >
          ({{ status.username }})
        </span>
      </div>

      <div class="flex gap-2 pt-1">
        <Button
          v-if="!status.token_available"
          variant="primary"
          size="sm"
          :disabled="busy"
          @click="onLogin"
        >
          <i aria-hidden="true" class="icon-[lucide--log-in] size-4 shrink-0" />
          Log in with HuggingFace
        </Button>
        <Button
          v-else
          variant="secondary"
          size="sm"
          :disabled="busy"
          @click="onLogout"
        >
          <i aria-hidden="true" class="icon-[lucide--log-out] size-4 shrink-0" />
          Log out
        </Button>
      </div>

      <p v-if="errorMessage" class="text-xs text-destructive-background-hover">
        {{ errorMessage }}
      </p>
    </div>

    <p class="text-xs text-muted-foreground">
      Tokens are stored locally and never leave this machine. Logging
      out removes the cached token from disk.
    </p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

import Button from '@/components/ui/button/Button.vue'
import {
  fetchHfAuthTokenStatus,
  logoutHfAuth,
  startHfAuthLogin,
  type HfAuthTokenStatusResponse
} from '@/platform/missingModel/serverDownloads/serverDownloadsApi'

const status = ref<HfAuthTokenStatusResponse>({
  token_available: false,
  username: null
})
const busy = ref(false)
const errorMessage = ref<string | null>(null)

// Re-poll after login so the panel reflects the new state. We don't
// know exactly when the user finishes the OAuth tab so we poll a few
// times after starting; once the token shows up, we stop.
let pollHandle: ReturnType<typeof setInterval> | null = null

async function refresh() {
  try {
    status.value = await fetchHfAuthTokenStatus()
  } catch (err) {
    console.warn('[HfAuthSettings] status fetch failed:', err)
  }
}

onMounted(() => {
  void refresh()
})

async function onLogin() {
  errorMessage.value = null
  busy.value = true
  try {
    const { authorize_url } = await startHfAuthLogin()
    window.open(authorize_url, '_blank', 'noopener,noreferrer')
    if (pollHandle === null) {
      pollHandle = setInterval(() => {
        void refresh().then(() => {
          if (status.value.token_available && pollHandle !== null) {
            clearInterval(pollHandle)
            pollHandle = null
          }
        })
      }, 1000)
    }
  } catch (err) {
    errorMessage.value =
      err instanceof Error ? err.message : 'Login failed.'
  } finally {
    busy.value = false
  }
}

async function onLogout() {
  errorMessage.value = null
  busy.value = true
  try {
    await logoutHfAuth()
    await refresh()
  } catch (err) {
    errorMessage.value =
      err instanceof Error ? err.message : 'Logout failed.'
  } finally {
    busy.value = false
  }
}
</script>
