<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <svg class="ico" aria-hidden="true">
    <use :href="`#i-${name}`" />
  </svg>
</template>
