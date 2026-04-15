<template>
  <div class="form-viewer-panel">
    <v-row class="field-grid">
      <v-col v-for="field in visibleFieldsInFlow" :key="field.key" cols="12" md="6">
        <div class="viewer-field">
          <div class="viewer-label">{{ field.label }}</div>
          <div class="viewer-value" :class="{ 'viewer-value--empty': isEmpty(model[field.key]) }">
            {{ formatValue(model[field.key]) }}
          </div>
        </div>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import type { DynamicFieldDefinition } from '@/composables/useDynamicForm';

type LayoutSectionField = { key: string; span?: number };
type LayoutSection = { title: string; description?: string; fields: (string | LayoutSectionField)[]; columns?: number };

const props = defineProps<{
  fields: DynamicFieldDefinition[];
  sections?: LayoutSection[];
  payload?: Record<string, unknown>;
}>();

const { supportedTypes, createInitialModel, isFieldVisible } = useDynamicForm();

const model = reactive<Record<string, unknown>>({});
const renderedFields = computed(() => props.fields.filter((field) => supportedTypes.has(field.type)));
const visibleFieldsInFlow = computed(() => {
  const byKey = new Map(renderedFields.value.map((field) => [field.key, field]));
  const ordered: DynamicFieldDefinition[] = [];
  const seen = new Set<string>();

  for (const section of props.sections ?? []) {
    for (const item of section.fields) {
      const key = typeof item === 'string' ? item : item.key;
      const field = byKey.get(key);
      if (!field || seen.has(key)) continue;
      if (isFieldVisible(field, model)) {
        ordered.push(field);
        seen.add(key);
      }
    }
  }

  for (const field of renderedFields.value) {
    if (seen.has(field.key)) continue;
    if (isFieldVisible(field, model)) {
      ordered.push(field);
      seen.add(field.key);
    }
  }

  return ordered;
});

const refreshModel = () => {
  const nextModel = {
    ...createInitialModel(props.fields),
    ...(props.payload ?? {}),
  };
  Object.keys(model).forEach((key) => delete model[key]);
  Object.assign(model, nextModel);
};

watch(() => props.fields, refreshModel, { deep: true, immediate: true });
watch(() => props.payload, refreshModel, { deep: true });

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '---';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.length ? value.map((item) => String(item)).join(', ') : '---';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
};

const isEmpty = (value: unknown): boolean => {
  if (value === null || value === undefined || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  return false;
};
</script>

<style scoped>
.form-viewer-panel {
  border: 1px solid #ebebeb;
  border-radius: 8px;
  background: #fff;
  padding: 32px 24px 24px;
}

.field-grid {
  margin-top: 10px;
}

.viewer-field {
  border: 1px solid #ebebeb;
  border-radius: 8px;
  padding: 12px;
  min-height: 90px;
}

.viewer-label {
  color: #414754;
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 8px;
}

.viewer-value {
  color: #2f3740;
  font-size: 14px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}

.viewer-value--empty {
  color: #8d949c;
  font-style: italic;
}
</style>
