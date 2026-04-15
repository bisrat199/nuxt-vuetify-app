<template>
  <v-container class="py-10">
    <v-row class="mb-6" align="center" justify="space-between">
      <v-col cols="12" md="8">
        <h1 class="text-h3 font-weight-bold">Nuxt + Vuetify Starter</h1>
        <p class="text-subtitle-1 text-medium-emphasis mt-2">
          Quick baseline UI with a toolbar, cards, alert, and a small form input.
        </p>
      </v-col>
      <v-col cols="12" md="4" class="d-flex md-justify-end">
        <v-btn color="primary" size="large" prepend-icon="mdi-rocket-launch">
          Deploy Ready
        </v-btn>
      </v-col>
    </v-row>

    <v-alert type="success" variant="tonal" class="mb-6" title="Setup Complete">
      Vuetify is installed and connected to your Nuxt app.
    </v-alert>

    <v-row>
      <v-col cols="12" md="4" v-for="item in cards" :key="item.title">
        <v-card rounded="lg" elevation="2" class="h-100">
          <v-card-title class="d-flex align-center ga-2">
            <v-icon :icon="item.icon" color="primary" />
            {{ item.title }}
          </v-card-title>
          <v-card-text class="text-medium-emphasis">{{ item.text }}</v-card-text>
          <v-card-actions>
            <v-btn variant="text" color="primary">Explore</v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <v-card class="mt-8" rounded="lg" elevation="1">
      <v-card-title>Quick Demo Form</v-card-title>
      <v-card-text>
        <v-text-field
          v-model="projectName"
          label="Project name"
          placeholder="My Nuxt Vuetify App"
          variant="outlined"
          prepend-inner-icon="mdi-folder-outline"
        />
        <p class="text-body-2 text-medium-emphasis mb-0">
          Current value: <strong>{{ projectName || 'Not set yet' }}</strong>
        </p>
      </v-card-text>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const projectName = ref('nuxt-vuetify-app')

const cards = [
  {
    title: 'Routing',
    text: 'Nuxt file-based routing is active using the pages directory.',
    icon: 'mdi-map-marker-path'
  },
  {
    title: 'UI System',
    text: 'Vuetify components, themes, and icons are now fully wired.',
    icon: 'mdi-view-dashboard-outline'
  },
  {
    title: 'Type Safety',
    text: 'TypeScript support remains enabled for faster confident changes.',
    icon: 'mdi-shield-check-outline'
  }
]
</script>
