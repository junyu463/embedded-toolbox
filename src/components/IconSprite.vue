<script setup lang="ts">
/** SVG 雪碧图容器，必须在应用根节点渲染一次。新增图标在此追加 symbol。 */
</script>

<template>
  <svg class="sprite" aria-hidden="true">
    <symbol id="i-term" viewBox="0 0 24 24"><path d="M4 7l4.5 5L4 17" /><path d="M12.5 17H20" /></symbol>
    <symbol id="i-wave" viewBox="0 0 24 24"><path d="M2 12h3.5l2-6 4 12 2.5-6H22" /></symbol>
    <symbol id="i-chip" viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 2.5v3M14 2.5v3M10 18.5v3M14 18.5v3M2.5 10h3M2.5 14h3M18.5 10h3M18.5 14h3" /></symbol>
    <symbol id="i-burn" viewBox="0 0 24 24"><path d="M12 3c3.2 3.6 5 6.2 5 9a5 5 0 01-10 0c0-2 .9-3.6 2.4-5" /><path d="M12 13.5v6" /></symbol>
    <symbol id="i-calc" viewBox="0 0 24 24"><rect x="4.5" y="3" width="15" height="18" rx="2" /><path d="M8 8h8M8.5 12.5h.01M12 12.5h.01M15.5 12.5h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01" /></symbol>
    <symbol id="i-doc" viewBox="0 0 24 24"><path d="M6 3h7.5L18 7.5V21H6z" /><path d="M13.5 3v4.5H18" /><path d="M9 12.5h6M9 16h4" /></symbol>
    <symbol id="i-usb" viewBox="0 0 24 24"><circle cx="12" cy="20" r="1.8" /><path d="M12 18.2V6" /><path d="M12 11l4.5-3.2V5.5" /><rect x="15" y="3.5" width="3.2" height="3.2" rx=".8" /><path d="M12 14L7.5 11V8.6" /><circle cx="7.5" cy="7.5" r="1.2" /></symbol>
    <symbol id="i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M12 3v2.6M12 18.4V21M3 12h2.6M18.4 12H21M5.8 5.8l1.8 1.8M16.4 16.4l1.8 1.8M18.2 5.8l-1.8 1.8M7.6 16.4l-1.8 1.8" /></symbol>
    <symbol id="i-sliders" viewBox="0 0 24 24"><path d="M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9" /><circle cx="15" cy="7.5" r="2.2" /><circle cx="8.5" cy="16.5" r="2.2" /></symbol>
    <symbol id="i-book" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 016.5 3H20v18H6.5A2.5 2.5 0 014 18.5z" /><path d="M8 3v18" /></symbol>
    <symbol id="i-link" viewBox="0 0 24 24"><path d="M10.5 13.5a4 4 0 015.7 0l2.1-2.1a4 4 0 10-5.7-5.7l-1.5 1.5" /><path d="M13.5 10.5a4 4 0 00-5.7 0l-2.1 2.1a4 4 0 105.7 5.7l1.5-1.5" /></symbol>
    <symbol id="i-plug" viewBox="0 0 24 24"><path d="M9 3v6M15 3v6" /><path d="M6 9h12v2.5a6 6 0 01-12 0z" /><path d="M12 17.5V21" /></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="M4.5 12.5l4.5 4.5L19.5 6.5" /></symbol>
    <symbol id="i-env" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M3.5 9h17" /><path d="M7.5 12.5l1.8 1.8-1.8 1.8M12.5 16.1h4" /></symbol>
    <symbol id="i-list" viewBox="0 0 24 24"><path d="M4 6.5h11M4 12h11M4 17.5h11" /><circle cx="19" cy="6.5" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="19" cy="17.5" r="1" /></symbol>
    <symbol id="i-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></symbol>
    <symbol id="i-star" viewBox="0 0 24 24"><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.8l5.9-.9z" /></symbol>
    <symbol id="i-x" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></symbol>
    <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></symbol>
    <symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5.5l10 6.5-10 6.5z" /></symbol>
    <symbol id="i-stop" viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1.5" /></symbol>
    <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" /></symbol>
    <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4a8.5 8.5 0 1010.5 10.5z" /></symbol>
    <symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s6-5.4 6-10a6 6 0 10-12 0c0 4.6 6 10 6 10z" /><circle cx="12" cy="11" r="2.2" /></symbol>
    <symbol id="i-folder" viewBox="0 0 24 24"><path d="M3.5 6.5h6l1.8 2.2h9.2v10.8h-17z" /></symbol>
    <symbol id="i-back" viewBox="0 0 24 24"><path d="M14.5 6l-6 6 6 6" /></symbol>
    <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 12a8 8 0 11-2.6-5.9" /><path d="M20 4v4.5h-4.5" /></symbol>
    <symbol id="i-hash" viewBox="0 0 24 24"><path d="M9.5 3.5l-2 17M16.5 3.5l-2 17M4.5 8.5h16M3.5 15.5h16" /></symbol>
    <symbol id="i-sum" viewBox="0 0 24 24"><path d="M17.5 5.5H8l5 6.5-5 6.5h9.5" /></symbol>
  </svg>
</template>

<style scoped>
.sprite { position: absolute; width: 0; height: 0; overflow: hidden; }
</style>
