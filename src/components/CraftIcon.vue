<script setup lang="ts">
export type CraftIconName =
  | 'sun'
  | 'moon'
  | 'seed'
  | 'shield'
  | 'heart'
  | 'sword'
  | 'clock'
  | 'tape'
  | 'map'
  | 'book'
  | 'trophy'
  | 'sound_on'
  | 'sound_off'
  | 'play'
  | 'check'
  | 'close'
  | 'swap'
  | 'warning'
  | 'spark';

defineProps<{
  name: CraftIconName;
  size?: number;
}>();
</script>

<template>
  <svg
    class="craft-ico"
    :width="size ?? 18"
    :height="size ?? 18"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <template v-if="name === 'sun'">
      <circle cx="12" cy="12" r="4.8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2" />
      <path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'moon'">
      <path d="M19.5 14.2A7.5 7.5 0 0 1 9.8 4.5a7.5 7.5 0 1 0 9.7 9.7Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'seed'">
      <path d="M12 3C7.5 7.2 6 11.4 6 14.5C6 18 8.7 20.8 12 20.8C15.3 20.8 18 18 18 14.5C18 11.4 16.5 7.2 12 3Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M12 9V17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'shield'">
      <path d="M12 3L19.5 6V12.5C19.5 17 16.2 19.9 12 21.5C7.8 19.9 4.5 17 4.5 12.5V6L12 3Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'heart'">
      <path d="M12 20.2C12 20.2 4 15.2 4 9.2C4 6.4 6.2 4.3 8.8 4.3C10.4 4.3 11.4 5.2 12 6.2C12.6 5.2 13.6 4.3 15.2 4.3C17.8 4.3 20 6.4 20 9.2C20 15.2 12 20.2 12 20.2Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'sword'">
      <path d="M19.5 4.5L13 11M19.5 4.5L15 5.5L8.5 12L12 15.5L18.5 9L19.5 4.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M6.5 11.5L12.5 17.5M8.5 15.5L4.5 19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="2" />
      <path d="M12 7.5V12L15 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'tape'">
      <rect x="3" y="7.5" width="18" height="9" rx="2" transform="rotate(-12 12 12)" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" />
      <path d="M8 10L16 14" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2" />
    </template>
    <template v-else-if="name === 'map'">
      <path d="M3.5 6.5L9 4.2L15 6.8L20.5 4.5V17.5L15 19.8L9 17.2L3.5 19.5V6.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M9 4.5V17M15 7V19.5" stroke="currentColor" stroke-width="1.8" />
    </template>
    <template v-else-if="name === 'book'">
      <path d="M4.5 5.5H10.5C11.6 5.5 12 6.2 12 7.2V19.5C12 18.6 11 18 10 18H4.5V5.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M19.5 5.5H13.5C12.4 5.5 12 6.2 12 7.2V19.5C12 18.6 13 18 14 18H19.5V5.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'trophy'">
      <path d="M7 4.5H17V10.5C17 13.5 14.8 15.8 12 15.8C9.2 15.8 7 13.5 7 10.5V4.5Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" />
      <path d="M7 6.5H4.2C4.2 9.5 5.4 11.2 7 11.5M17 6.5H19.8C19.8 9.5 18.6 11.2 17 11.5M12 15.8V19.5M8.5 19.5H15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'sound_on'">
      <path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M16.5 9C17.8 10.2 17.8 13.8 16.5 15M19 6.8C21.2 9.2 21.2 14.8 19 17.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'sound_off'">
      <path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M16.5 9.5L21 14M21 9.5L16.5 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'play'">
      <path d="M7 5L19 12L7 19V5Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'check'">
      <path d="M5 12.5L9.8 17.2L19.5 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'close'">
      <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'swap'">
      <path d="M7 4V16M7 4L4 7M7 4L10 7M17 20V8M17 20L14 17M17 20L20 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </template>
    <template v-else-if="name === 'warning'">
      <path d="M12 3.5L21 19.5H3L12 3.5Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M12 9.5V13.5M12 16.5H12.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
    </template>
    <template v-else-if="name === 'spark'">
      <path d="M12 2.5L14.5 9.5L21.5 12L14.5 14.5L12 21.5L9.5 14.5L2.5 12L9.5 9.5L12 2.5Z" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>
  </svg>
</template>

<style scoped>
.craft-ico {
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
