<template>
  <v-btn
    :type="type"
    :size="size"
    :disabled="disabled"
    :color="color"
    :variant="variant"
    rounded="lg"
    class="common-button"
    @click="$emit('click', $event)"
  >
    <slot />
  </v-btn>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  intent?: 'primary' | 'secondary' | 'outline';
  size?: 'x-small' | 'small' | 'default' | 'large' | 'x-large' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
}>(), {
  intent: 'primary',
  size: 'default',
  type: 'button',
  disabled: false,
});

defineEmits<{
  click: [event: MouseEvent];
}>();

const color = computed(() => {
  if (props.intent === 'secondary') return 'grey-darken-1';
  return 'primary';
});

const variant = computed(() => {
  if (props.intent === 'outline') return 'outlined';
  if (props.intent === 'secondary') return 'tonal';
  return 'flat';
});
</script>

<style scoped>
.common-button {
  text-transform: none;
  font-weight: 600;
}
</style>
