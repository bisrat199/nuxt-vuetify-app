<template>
  <div class="editor-wrap" :style="{ width }">
    <textarea
      ref="textareaRef"
      class="editor-textarea"
      :style="{ height: normalizedHeight }"
      :value="value"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
    />
    <slot v-if="false" />
  </div>
</template>

<script setup lang="ts">
type MountDisposable = { dispose: () => void };
type MountEditor = {
  layout: () => void;
  revealLine: (lineNumber: number, scrollType?: number) => void;
  getModel: () => { getLineCount: () => number };
  onDidFocusEditorWidget: (listener: () => void) => MountDisposable;
  onDidBlurEditorWidget: (listener: () => void) => MountDisposable;
};

const props = withDefaults(defineProps<{
  value: string;
  width?: string;
  height?: string | number;
  language?: string;
  theme?: string;
  options?: Record<string, unknown>;
}>(), {
  width: '100%',
  height: '420px',
  language: 'json',
  theme: 'vs',
  options: () => ({}),
});

const emit = defineEmits<{
  'update:value': [value: string];
  mount: [editor: MountEditor];
}>();

const textareaRef = ref<HTMLTextAreaElement | null>(null);
const focusListeners = new Set<() => void>();
const blurListeners = new Set<() => void>();

const normalizedHeight = computed(() => typeof props.height === 'number' ? `${props.height}px` : props.height);

const getLineCount = () => {
  if (!textareaRef.value) return 1;
  return Math.max(1, textareaRef.value.value.split('\n').length);
};

const editorApi: MountEditor = {
  layout: () => {
    return;
  },
  revealLine: (lineNumber: number) => {
    if (!textareaRef.value) return;
    const lines = textareaRef.value.value.split('\n');
    const target = Math.max(1, Math.min(lineNumber, lines.length));
    let cursor = 0;
    for (let i = 0; i < target - 1; i += 1) {
      cursor += lines[i].length + 1;
    }
    textareaRef.value.focus();
    textareaRef.value.setSelectionRange(cursor, cursor);
  },
  getModel: () => ({
    getLineCount,
  }),
  onDidFocusEditorWidget: (listener: () => void) => {
    focusListeners.add(listener);
    return {
      dispose: () => {
        focusListeners.delete(listener);
      },
    };
  },
  onDidBlurEditorWidget: (listener: () => void) => {
    blurListeners.add(listener);
    return {
      dispose: () => {
        blurListeners.delete(listener);
      },
    };
  },
};

const onInput = (event: Event) => {
  const target = event.target as HTMLTextAreaElement;
  emit('update:value', target.value);
};

const onFocus = () => {
  focusListeners.forEach((listener) => listener());
};

const onBlur = () => {
  blurListeners.forEach((listener) => listener());
};

onMounted(() => {
  emit('mount', editorApi);
});
</script>

<style scoped>
.editor-wrap {
  display: block;
}

.editor-textarea {
  width: 100%;
  min-height: 240px;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  outline: none;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 13px;
  line-height: 1.45;
  color: #24303b;
  background: #ffffff;
}

.editor-textarea:focus {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 0 1px rgba(var(--v-theme-primary), 0.25);
}
</style>
