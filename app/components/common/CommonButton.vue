<template>
  <v-btn
    :type="type"
    :size="size"
    :disabled="disabled"
    :color="color"
    :variant="variant"
    rounded="lg"
    class="common-button"
    :class="buttonClass"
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

const buttonClass = computed(() => {
  return [
    `common-button--${props.intent}`,
    `common-button--size-${props.size}`,
  ];
});
</script>

<style scoped>
.common-button {
  text-transform: none;
  font-weight: 700;
  letter-spacing: 0.01em;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    filter 0.18s ease;
}

.common-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.common-button:active:not(:disabled) {
  transform: translateY(0);
}

.common-button:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(11, 114, 133, 0.22);
}

.common-button--primary {
  background-image: linear-gradient(135deg, #0b7285, #0f8ea4);
  box-shadow: 0 8px 18px rgba(11, 114, 133, 0.22);
}

.common-button--primary:hover:not(:disabled) {
  filter: saturate(1.08) brightness(1.02);
  box-shadow: 0 10px 22px rgba(11, 114, 133, 0.26);
}

.common-button--secondary {
  color: #173445;
  background: rgba(23, 52, 69, 0.08);
}

.common-button--secondary:hover:not(:disabled) {
  background: rgba(23, 52, 69, 0.14);
}

.common-button--outline {
  border-width: 1.5px;
}

.common-button--outline:hover:not(:disabled) {
  background: rgba(11, 114, 133, 0.08);
}

.common-button--size-lg,
.common-button--size-large,
.common-button--size-xl,
.common-button--size-x-large {
  min-height: 44px;
  padding-inline: 20px;
}

.common-button:disabled {
  opacity: 0.55;
  box-shadow: none;
}
</style>
