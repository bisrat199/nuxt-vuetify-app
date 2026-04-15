<template>
  <v-app>
    <NuxtRouteAnnouncer />
    <v-main>
      <NuxtPage />
    </v-main>
  </v-app>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap');

:root {
  --brand-accent: #0b7285;
}

html,
body,
#__nuxt {
  font-family: "Space Grotesk", "Segoe UI", sans-serif;
}
</style>
