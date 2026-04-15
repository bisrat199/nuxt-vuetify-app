<template>
  <v-card class="playground-shell" :class="shellStateClass" rounded="lg">
    <v-expansion-panels v-model="panelModel" variant="accordion" class="playground-panels">
      <v-expansion-panel>
        <v-expansion-panel-title class="text-subtitle-1 font-weight-semibold py-4">
          <span :id="editorLabelId" class="d-inline-flex align-center flex-wrap gap-2">
            {{ panelTitle }}
            <v-chip v-if="parseError" color="error" size="small" variant="flat">Invalid JSON</v-chip>
            <v-chip v-else-if="shapeWarning" color="warning" size="small" variant="flat">
              Schema warning
            </v-chip>
          </span>
        </v-expansion-panel-title>
        <v-expansion-panel-text class="px-0">
          <div ref="scrollAnchorRef" class="playground-scroll-top" tabindex="-1" />

          <div class="toolbar-row mb-3">
            <p class="text-body-2 text-medium-emphasis mb-0 toolbar-hint">
              Form edits update <code>submission_create_request.payload</code> in the JSON in real time.
              JSON edits apply to the form only after <strong>Render</strong>. Reset restores
              <code>{{ sampleFilename }}</code>.
            </p>
            <CommonButton
              intent="outline"
              size="md"
              class="copy-btn"
              :disabled="!jsonText.length"
              @click="copyJson"
            >
              <span class="d-inline-flex align-center gap-1">
                <v-icon icon="mdi-content-copy" size="18" />
                Copy JSON
              </span>
            </CommonButton>
          </div>

          <div v-if="parseError" ref="errorBlockRef" class="mb-3">
            <v-alert type="error" variant="tonal" title="JSON error" :text="parseError" />
          </div>
          <v-alert
            v-if="shapeWarning"
            type="warning"
            variant="tonal"
            class="mb-3"
            title="Schema shape"
            :text="shapeWarning"
          />

          <div
            class="json-editor-wrap"
            role="region"
            :aria-labelledby="editorLabelId"
          >
            <div
              class="monaco-host"
              :aria-busy="!monacoReady"
              aria-live="polite"
            >
              <ClientOnly>
                <MonacoEditor
                  v-model:value="jsonText"
                  class="monaco-json-editor"
                  language="json"
                  theme="vs"
                  width="100%"
                  :height="monacoHeightCss"
                  :options="monacoEditorOptions"
                  @mount="onMonacoMount"
                >
                  <template #default>
                    <div class="monaco-loading">
                      <v-progress-circular
                        indeterminate
                        color="primary"
                        size="48"
                        width="4"
                        aria-hidden="true"
                      />
                      <p class="text-body-2 text-medium-emphasis mt-4 mb-0">
                        Loading code editor…
                      </p>
                      <p class="text-caption text-medium-emphasis mt-2 mb-0">
                        First open can take a few seconds; later visits are faster.
                      </p>
                    </div>
                  </template>
                </MonacoEditor>
              </ClientOnly>
            </div>
            <div class="json-scroll-fabs" aria-label="Scroll JSON editor">
              <v-tooltip location="left" text="Top of JSON">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    class="json-fab"
                    color="primary"
                    elevation="3"
                    icon="mdi-chevron-double-up"
                    size="small"
                    variant="flat"
                    type="button"
                    @click="scrollJsonTop"
                  />
                </template>
              </v-tooltip>
              <v-tooltip location="left" text="Bottom of JSON">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    class="json-fab"
                    color="primary"
                    elevation="3"
                    icon="mdi-chevron-double-down"
                    size="small"
                    variant="flat"
                    type="button"
                    @click="scrollJsonBottom"
                  />
                </template>
              </v-tooltip>
            </div>
          </div>

          <div class="action-row">
            <CommonButton intent="secondary" size="lg" :disabled="resetDisabled" @click="emit('reset')">
              Reset to sample
            </CommonButton>
            <CommonButton
              intent="primary"
              size="lg"
              @mousedown.prevent
              @click="emit('render')"
            >
              Render
            </CommonButton>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </v-card>
</template>

<script setup lang="ts">
type MonacoDisposable = { dispose: () => void };
type MonacoModelLike = { getLineCount: () => number };
type MonacoEditorLike = {
  layout: () => void;
  revealLine: (lineNumber: number, scrollType?: number) => void;
  getModel: () => MonacoModelLike | null;
  onDidFocusEditorWidget: (listener: () => void) => MonacoDisposable;
  onDidBlurEditorWidget: (listener: () => void) => MonacoDisposable;
};
type MonacoEditorOptions = Record<string, unknown>;

const jsonText = defineModel<string>('jsonText', { required: true });

const props = defineProps<{
  panelTitle: string;
  sampleFilename: string;
  parseError: string | null;
  shapeWarning: string | null;
  resetDisabled: boolean;
}>();

const emit = defineEmits<{
  render: [];
  reset: [];
  'monaco-focus': [];
  'monaco-blur': [];
}>();

const { $notifier } = useNuxtApp();
const editorLabelId = useId();

/** Vuetify may bind a number (active index) or an array of indices depending on version / props. */
const panelModel = ref<number | number[]>([]);

const isPlaygroundPanelOpen = (model: number | number[] | undefined | null): boolean => {
  if (model == null) return false;
  if (Array.isArray(model)) return model.includes(0);
  return model === 0;
};
const scrollAnchorRef = ref<HTMLElement | null>(null);
const errorBlockRef = ref<HTMLElement | null>(null);

const monacoCodeEditor = shallowRef<MonacoEditorLike | null>(null);
const monacoReady = ref(false);
const monacoFocusDisposables: MonacoDisposable[] = [];

/** Must be a CSS length string — numeric height is applied raw and can collapse to 0. */
const monacoHeightCss = 'min(58vh, 520px)';

const monacoBaseOptions: MonacoEditorOptions = {
  lineNumbers: 'on',
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  fontSize: 13,
  tabSize: 2,
  insertSpaces: true,
  folding: true,
  bracketPairColorization: { enabled: true },
  glyphMargin: false,
  renderLineHighlight: 'line',
  padding: { top: 8, bottom: 8 },
  automaticLayout: true,
  formatOnPaste: true,
  formatOnType: true,
  quickSuggestions: false,
  suggestOnTriggerCharacters: false,
  wordBasedSuggestions: 'off',
};

const monacoEditorOptions = computed((): MonacoEditorOptions => ({
  ...monacoBaseOptions,
  ariaLabel: `${props.panelTitle}. JSON editor.`,
}));

const shellStateClass = computed(() =>
  props.parseError ? 'playground-shell--error' : 'playground-shell--ok'
);

const onMonacoMount = (ed: MonacoEditorLike) => {
  monacoFocusDisposables.splice(0).forEach((d) => d.dispose());
  monacoCodeEditor.value = ed;
  monacoReady.value = true;
  monacoFocusDisposables.push(
    ed.onDidFocusEditorWidget(() => emit('monaco-focus')),
    ed.onDidBlurEditorWidget(() => emit('monaco-blur'))
  );
  nextTick(() => {
    requestAnimationFrame(() => {
      ed.layout();
      requestAnimationFrame(() => ed.layout());
    });
  });
};

onUnmounted(() => {
  monacoFocusDisposables.splice(0).forEach((d) => d.dispose());
});

const relayoutMonaco = () => {
  const ed = monacoCodeEditor.value;
  if (!ed) return;
  nextTick(() => {
    requestAnimationFrame(() => {
      ed.layout();
      requestAnimationFrame(() => ed.layout());
    });
  });
};

const scrollJsonTop = () => {
  const ed = monacoCodeEditor.value;
  if (!ed) return;
  ed.revealLine(1, 0);
};

const scrollJsonBottom = () => {
  const ed = monacoCodeEditor.value;
  const model = ed?.getModel();
  if (!ed || !model) return;
  const last = model.getLineCount();
  ed.revealLine(last, 0);
};

const copyJson = async () => {
  try {
    await navigator.clipboard.writeText(jsonText.value);
    $notifier.showMessage({ content: 'JSON copied to clipboard', color: 'success' });
  } catch {
    $notifier.showMessage({ content: 'Could not copy to clipboard', color: 'error' });
  }
};

watch(
  () => props.parseError,
  (msg) => {
    if (msg) {
      panelModel.value = [0];
      nextTick(() => {
        const block = errorBlockRef.value;
        if (block) {
          block.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        scrollAnchorRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }
);

watch(panelModel, (open) => {
  if (isPlaygroundPanelOpen(open)) {
    nextTick(() => {
      scrollAnchorRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      relayoutMonaco();
    });
  }
});
</script>

<style scoped>
.playground-shell {
  border-width: 2px;
  border-style: solid;
  border-color: #ebebeb;
  transition:
    border-color 0.25s ease,
    box-shadow 0.25s ease;
}

.playground-shell--ok {
  border-color: rgb(var(--v-theme-success));
  box-shadow: 0 0 0 1px rgba(var(--v-theme-success), 0.2);
}

.playground-shell--error {
  border-color: rgb(var(--v-theme-error));
  box-shadow:
    0 0 0 1px rgba(var(--v-theme-error), 0.35),
    0 0 20px rgba(var(--v-theme-error), 0.28);
}

.playground-panels :deep(.v-expansion-panel-title) {
  min-height: 52px;
}

.toolbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.toolbar-hint {
  flex: 1 1 220px;
  max-width: 100%;
}

.copy-btn {
  flex-shrink: 0;
}

.copy-btn :deep(.v-btn__content) {
  gap: 4px;
}

.json-editor-wrap {
  position: relative;
  padding-right: 44px;
}

/* Reserve space so loading + Monaco never collapse to 0 height (expansion panel / ClientOnly). */
.monaco-host {
  width: 100%;
  min-height: min(58vh, 520px);
  height: min(58vh, 520px);
  box-sizing: border-box;
}

.monaco-json-editor {
  display: block;
  width: 100%;
  min-height: min(58vh, 520px);
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.monaco-json-editor :deep(.monaco-editor) {
  border-radius: 8px;
}

.monaco-loading {
  box-sizing: border-box;
  min-height: min(58vh, 520px);
  height: min(58vh, 520px);
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  border: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: rgba(var(--v-theme-surface), 0.6);
}

.json-scroll-fabs {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 2;
  pointer-events: auto;
}

.json-fab {
  opacity: 0.92;
}

.json-fab:hover {
  opacity: 1;
}

.action-row {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 16px;
}

.playground-scroll-top {
  scroll-margin-top: 88px;
}
</style>
