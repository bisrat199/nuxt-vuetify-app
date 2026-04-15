<template>
  <div class="dynamic-form">
    <v-alert
      v-if="unsupportedFields.length"
      class="unsupported-fields-banner"
      type="info"
      variant="tonal"
      density="compact"
      border="start"
      role="status"
      aria-live="polite"
    >
      {{ skippedFieldsBannerText }}
    </v-alert>

    <!-- Figma-style horizontal stepper: underline on active, tick when step validates -->
    <div v-if="isStepper" class="stepper-panel stepper-shell">
      <nav class="stepper-nav" aria-label="Form steps">
        <button
          v-for="(section, index) in sections"
          :key="`${section.title}-${index}`"
          type="button"
          class="stepper-nav-item"
          :class="stepNavItemClass(index + 1)"
          :disabled="isStepNavDisabled(index + 1)"
          :aria-current="index + 1 === activeStep ? 'step' : undefined"
          @click="goToStep(index + 1)"
        >
          <span class="stepper-nav-inner">
            <span class="stepper-nav-label">{{ stepperNavTitle(section.title) }}</span>
            <span
              v-if="stepCompletion[index]"
              class="stepper-check"
              :class="stepCheckClass(index + 1)"
              aria-hidden="true"
            >
              <v-icon icon="mdi-check" size="14" />
            </span>
          </span>
        </button>
      </nav>
    </div>

    <div class="stepper-panel stepper-body-shell">
      <v-form ref="formRef" @submit.prevent="handleSubmit">
      <div v-if="sectionHeaderDisplay" class="step-section-header">
        <div class="step-section-title">{{ sectionHeaderDisplay.title }}</div>
        <div v-if="sectionHeaderDisplay.description" class="step-section-description">
          {{ sectionHeaderDisplay.description }}
        </div>
      </div>

      <v-row class="field-grid">
        <template v-for="field in currentRenderedFields" :key="field.key">
          <v-col v-if="isFieldVisible(field, model)" cols="12" :md="getFieldMdCols(field.key)" class="field-col">
            <div class="field-label">
              {{ field.label }}
              <span v-if="isFieldRequired(field, model)" class="required-mark">*</span>
            </div>
            <v-textarea
              v-if="field.type === 'text'"
              v-model="model[field.key]"
              :placeholder="field.placeholder"
              :hint="field.help_text"
              persistent-hint
              :readonly="field.readonly"
              :disabled="!isFieldEnabled(field, model)"
              :rules="createRules(field, model)"
              auto-grow
              variant="outlined"
              class="field-input"
            />

            <v-select
              v-else-if="field.type === 'enum'"
              :model-value="(model[field.key] as string | null | undefined) ?? null"
              :items="getEnumItems(field)"
              :hint="field.help_text"
              persistent-hint
              :readonly="field.readonly"
              :disabled="!isFieldEnabled(field, model)"
              :rules="createRules(field, model)"
              variant="outlined"
              class="field-input"
              @update:model-value="(value) => (model[field.key] = value)"
            />

            <v-input
              v-else-if="field.type === 'multi_enum'"
              :model-value="model[field.key]"
              :rules="createRules(field, model)"
              class="field-checkbox-group"
              hide-details="auto"
            >
              <v-row class="ma-0">
                <v-col
                  v-for="option in field.constraints?.enum ?? []"
                  :key="`${field.key}-${option}`"
                  cols="12"
                  md="6"
                  class="pa-0 pb-2"
                >
                  <v-checkbox
                    :model-value="isMultiEnumOptionSelected(field.key, option)"
                    :label="getEnumOptionLabel(field, option)"
                    color="primary"
                    density="compact"
                    false-icon="mdi-checkbox-blank-circle-outline"
                    true-icon="mdi-check-circle-outline"
                    :disabled="!isFieldEnabled(field, model)"
                    hide-details
                    @update:model-value="(checked) => toggleMultiEnum(field.key, option, checked)"
                  />
                </v-col>
              </v-row>
            </v-input>

            <v-switch
              v-else-if="field.type === 'boolean'"
              v-model="model[field.key]"
              :label="booleanSwitchLabel(field.key)"
              :hint="field.help_text"
              persistent-hint
              :readonly="field.readonly"
              :disabled="!isFieldEnabled(field, model)"
              :rules="createRules(field, model)"
              color="primary"
              inset
              class="field-switch"
            />

            <v-text-field
              v-else
              v-model="model[field.key]"
              :placeholder="field.placeholder"
              :hint="field.help_text"
              persistent-hint
              :type="inputType(field.type)"
              :step="inputStep(field.type)"
              :readonly="field.readonly"
              :disabled="!isFieldEnabled(field, model)"
              :rules="createRules(field, model)"
              variant="outlined"
              class="field-input"
            />
          </v-col>
        </template>
      </v-row>

      <div class="action-row">
        <CommonButton
          intent="secondary"
          size="lg"
          :disabled="isStepper && activeStep === 1"
          @click="isStepper ? handleBack() : handleReset()"
        >
          {{ secondaryLabel }}
        </CommonButton>
        <CommonButton intent="primary" size="lg" type="submit" :disabled="!canSubmitAction">
          {{ submitLabel }}
        </CommonButton>
      </div>
      </v-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DynamicFieldDefinition } from '@/composables/useDynamicForm';
type LayoutSectionField = { key: string; span?: number };
type LayoutSection = { title: string; description?: string; fields: (string | LayoutSectionField)[]; columns?: number };
type EnumLabelMap = Record<string, string>;
type EnumOptionItem = { title: string; value: string };

const props = defineProps<{
  fields: DynamicFieldDefinition[];
  sections?: LayoutSection[];
  initialPayload?: Record<string, unknown>;
  submitButtonText?: string;
  resetButtonText?: string;
}>();

const emit = defineEmits<{
  submit: [payload: Record<string, unknown>];
  reset: [payload: Record<string, unknown>];
  /** Visible field values (debounced); for live JSON / submission sync in playgrounds. */
  'payload-update': [payload: Record<string, unknown>];
}>();

const {
  supportedTypes,
  createInitialModel,
  isFieldVisible,
  isFieldEnabled,
  isFieldRequired,
  createRules,
} =
  useDynamicForm();

const formRef = ref();
const activeStep = ref(1);
// Render only supported MVP field types; unsupported types are intentionally skipped.
const renderedFields = computed(() => props.fields.filter((field) => supportedTypes.has(field.type)));
const unsupportedFields = computed(() =>
  props.fields.filter((field) => !supportedTypes.has(field.type))
);

const skippedFieldsBannerText = computed(() => {
  const list = unsupportedFields.value;
  if (!list.length) return '';
  const maxShown = 8;
  const parts = list.map((f) => `${f.key} (${f.type})`);
  const shown = parts.slice(0, maxShown).join(', ');
  const more = parts.length > maxShown ? ` …and ${parts.length - maxShown} more` : '';
  const n = list.length;
  return `${n} field${n === 1 ? '' : 's'} skipped (unsupported type${n === 1 ? '' : 's'}): ${shown}${more}.`;
});
const toInitialModel = (fields: DynamicFieldDefinition[], payload?: Record<string, unknown>) => ({
  ...createInitialModel(fields),
  ...(payload ?? {}),
});
const model = reactive<Record<string, unknown>>(toInitialModel(props.fields, props.initialPayload));
const isStepper = computed(() => (props.sections?.length ?? 0) > 1);
const sections = computed(() => props.sections ?? []);
const isLastStep = computed(() => activeStep.value === sections.value.length);
const currentSectionFieldKeys = computed(() => {
  if (!isStepper.value) return null;
  const section = sections.value[activeStep.value - 1];
  if (!section) return null;
  return new Set(section.fields.map((f) => typeof f === 'string' ? f : f.key));
});
const currentSection = computed(() => {
  if (!isStepper.value) return null;
  return sections.value[activeStep.value - 1] ?? null;
});

/** Step header in stepper mode; same block for a single layout section in standard (non-stepper) forms. */
const sectionHeaderDisplay = computed((): { title: string; description?: string } | null => {
  if (isStepper.value) {
    const s = currentSection.value;
    if (!s) return null;
    return { title: s.title, description: s.description };
  }
  if (sections.value.length === 1) {
    const s = sections.value[0];
    if (!s) return null;
    return { title: s.title, description: s.description };
  }
  return null;
});

const fieldSpanMap = computed(() => {
  const map = new Map<string, number | null>();
  if (!props.sections) return map;
  
  for (const section of props.sections) {
    for (const fieldEntry of section.fields) {
      if (typeof fieldEntry === 'string') {
        map.set(fieldEntry, null);
      } else {
        map.set(fieldEntry.key, fieldEntry.span ?? null);
      }
    }
  }
  
  return map;
});

const getFieldMdCols = (fieldKey: string): number => {
  const sectionForCols = isStepper.value
    ? currentSection.value
    : sections.value.length === 1
      ? sections.value[0]
      : null;
  if (sectionForCols?.columns === 1) {
    return 12;
  }

  const span = fieldSpanMap.value.get(fieldKey);
  return span ?? 6;
};

const currentRenderedFields = computed(() => {
  if (!isStepper.value) return renderedFields.value;
  const section = sections.value[activeStep.value - 1];
  if (!section) return [];

  const fieldByKey = new Map(renderedFields.value.map((field) => [field.key, field]));
  return section.fields
    .map((entry) => (typeof entry === 'string' ? entry : entry.key))
    .map((key) => fieldByKey.get(key))
    .filter((field): field is DynamicFieldDefinition => Boolean(field));
});

const fieldsForStep = (stepIndex1: number) => {
  const section = sections.value[stepIndex1 - 1];
  if (!section) return [];
  const fieldByKey = new Map(renderedFields.value.map((field) => [field.key, field]));
  return section.fields
    .map((entry) => (typeof entry === 'string' ? entry : entry.key))
    .map((key) => fieldByKey.get(key))
    .filter((field): field is DynamicFieldDefinition => Boolean(field));
};

/** All validation rules pass for this field (visible + enabled fields only). */
const isFieldValueValid = (field: DynamicFieldDefinition): boolean => {
  if (!isFieldVisible(field, model) || !isFieldEnabled(field, model)) return true;
  const value = model[field.key];
  for (const rule of createRules(field, model)) {
    if (rule(value) !== true) return false;
  }
  return true;
};

/** Full validation for every visible field in the step (used for jumping forward / consistency with Next). */
const isStepComplete = (stepIndex1: number): boolean => {
  return fieldsForStep(stepIndex1).every((field) => {
    if (!isFieldVisible(field, model) || !isFieldEnabled(field, model)) return true;
    return isFieldValueValid(field);
  });
};

const fieldsForCurrentAction = computed<DynamicFieldDefinition[]>(() => {
  if (!isStepper.value) return renderedFields.value;
  if (!isLastStep.value) return currentRenderedFields.value;
  return renderedFields.value;
});

const canSubmitAction = computed(() =>
  fieldsForCurrentAction.value.every((field) => {
    if (!isFieldVisible(field, model) || !isFieldEnabled(field, model)) return true;
    return isFieldValueValid(field);
  })
);

/** Tick badge: mandatory (and conditionally required) fields satisfied for this step. */
const isStepMandatorySatisfied = (stepIndex1: number): boolean => {
  return fieldsForStep(stepIndex1).every((field) => {
    if (!isFieldVisible(field, model) || !isFieldEnabled(field, model)) return true;
    if (!isFieldRequired(field, model)) return true;
    return isFieldValueValid(field);
  });
};

const stepCompletion = computed(() => sections.value.map((_, i) => isStepMandatorySatisfied(i + 1)));

const isStepNavDisabled = (stepIndex1: number) => {
  if (stepIndex1 <= activeStep.value) return false;
  for (let s = activeStep.value; s < stepIndex1; s++) {
    if (!isStepComplete(s)) return true;
  }
  return false;
};

const stepNavItemClass = (stepIndex1: number) => ({
  'stepper-nav-item--past': stepIndex1 < activeStep.value,
  'stepper-nav-item--active': stepIndex1 === activeStep.value,
  'stepper-nav-item--future': stepIndex1 > activeStep.value,
});

const stepCheckClass = (stepIndex1: number) => ({
  'stepper-check--active': stepIndex1 === activeStep.value,
  'stepper-check--past': stepIndex1 !== activeStep.value,
});

const goToStep = (stepIndex1: number) => {
  if (!isStepper.value) return;
  if (stepIndex1 === activeStep.value) return;
  if (isStepNavDisabled(stepIndex1)) return;
  activeStep.value = stepIndex1;
  nextTick(() => formRef.value?.resetValidation());
};

const resetModelFromProps = () => {
  const nextModel = toInitialModel(props.fields, props.initialPayload);
  Object.keys(model).forEach((key) => delete model[key]);
  Object.assign(model, nextModel);
  activeStep.value = 1;
  nextTick(() => formRef.value?.resetValidation());
};

/** Deep: field defs change. Shallow on initialPayload: same object ref can be mutated in-place for live JSON sync. */
watch(() => props.fields, resetModelFromProps, { deep: true, immediate: true });
watch(() => props.initialPayload, resetModelFromProps);

const inputType = (type: string) => {
  if (type === 'email') return 'email';
  if (type === 'phone') return 'tel';
  if (type === 'number' || type === 'integer' || type === 'decimal') return 'number';
  if (type === 'date') return 'date';
  if (type === 'datetime') return 'datetime-local';
  return 'text';
};

const inputStep = (type: string) => {
  if (type === 'integer') return '1';
  if (type === 'decimal' || type === 'number') return 'any';
  return undefined;
};

const booleanSwitchLabel = (fieldKey: string) => {
  return model[fieldKey] === true ? 'Yes' : 'No';
};

const getEnumLabels = (field: DynamicFieldDefinition): EnumLabelMap => {
  const raw = (field.constraints as Record<string, unknown> | undefined)?.enum_labels;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as EnumLabelMap;
};

const getEnumItems = (field: DynamicFieldDefinition): EnumOptionItem[] => {
  const values = Array.isArray(field.constraints?.enum)
    ? field.constraints.enum.map((value) => String(value))
    : [];
  const labels = getEnumLabels(field);
  return values.map((value) => ({
    value,
    title: labels[value] ?? value,
  }));
};

const getEnumOptionLabel = (field: DynamicFieldDefinition, option: string): string => {
  const labels = getEnumLabels(field);
  return labels[option] ?? option;
};

const submitLabel = computed(() =>
  isStepper.value && !isLastStep.value ? 'Next' : (props.submitButtonText?.trim() || 'Submit')
);

const secondaryLabel = computed(() =>
  isStepper.value ? 'Back' : (props.resetButtonText?.trim() || 'Reset')
);

const stepperNavTitle = (title: string) => {
  return title.replace(/^\s*step\s*\d+\s*:\s*/i, '').trim();
};

const toggleMultiEnum = (fieldKey: string, option: string, checked: boolean | null) => {
  // Keep multi-select values as a plain string[] for consistent payload shape.
  const current = Array.isArray(model[fieldKey]) ? [...model[fieldKey] as string[]] : [];
  if (checked) {
    if (!current.includes(option)) current.push(option);
  } else {
    const index = current.indexOf(option);
    if (index >= 0) current.splice(index, 1);
  }
  model[fieldKey] = current;
};

const isMultiEnumOptionSelected = (fieldKey: string, option: string): boolean => {
  const value = model[fieldKey];
  return Array.isArray(value) && value.some((item) => item === option);
};

const getVisiblePayload = () => {
  const payload: Record<string, unknown> = {};
  renderedFields.value.forEach((field) => {
    if (isFieldVisible(field, model)) {
      payload[field.key] = model[field.key];
    }
  });
  return payload;
};

let payloadLiveTimer: ReturnType<typeof setTimeout> | null = null;
const flushPayloadLive = () => {
  payloadLiveTimer = null;
  emit('payload-update', getVisiblePayload());
};
const schedulePayloadLive = () => {
  if (payloadLiveTimer) clearTimeout(payloadLiveTimer);
  payloadLiveTimer = setTimeout(flushPayloadLive, 100);
};

watch(model, schedulePayloadLive, { deep: true });

onMounted(() => {
  schedulePayloadLive();
});

onUnmounted(() => {
  if (payloadLiveTimer) clearTimeout(payloadLiveTimer);
});

const handleSubmit = async () => {
  const form = formRef.value;
  const result = await form?.validate();
  if (!result?.valid) return;
  if (isStepper.value && !isLastStep.value) {
    activeStep.value += 1;
    return;
  }
  emit('submit', getVisiblePayload());
};

const handleBack = () => {
  if (!isStepper.value) return;
  if (activeStep.value > 1) {
    activeStep.value -= 1;
    return;
  }
};

const handleReset = () => {
  const nextModel = toInitialModel(props.fields, props.initialPayload);
  Object.keys(model).forEach((key) => delete model[key]);
  Object.assign(model, nextModel);
  activeStep.value = 1;
  formRef.value?.resetValidation();
  emit('reset', getVisiblePayload());
};
</script>

<style scoped>
.dynamic-form {
  margin-top: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-grid {
  margin-top: 10px;
}

.field-col {
  margin-bottom: 0;
}

.field-label {
  color: #414754;
  font-size: 18px;
  font-weight: 600;
  line-height: 22px;
  margin-bottom: 10px;
}

.required-mark {
  color: #c62828;
  margin-left: 4px;
}

:deep(.field-input .v-field) {
  border-radius: 5px;
  min-height: 56px;
}

:deep(.field-input .v-field__outline) {
  --v-field-border-opacity: 1;
  color: #ced4db;
}

:deep(.field-input input),
:deep(.field-input textarea),
:deep(.field-input .v-field__input) {
  color: #414754;
  font-size: 16px;
}

.field-switch {
  margin-top: 6px;
}

:deep(.field-checkbox-group .v-selection-control__wrapper) {
  color: var(--brand-accent);
}

:deep(.field-checkbox-group .v-label) {
  color: #484d53;
  font-size: 18px;
  font-weight: 500;
}

.action-row {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
  gap: 16px;
}

.action-row :deep(button:disabled) {
  opacity: 0.5;
  cursor: not-allowed;
}

.unsupported-fields-banner {
  margin-bottom: 12px;
}

/* Figma-style horizontal stepper */
.stepper-nav {
  display: flex;
  align-items: stretch;
  gap: 0;
  padding: 4px 8px 0;
  overflow-x: auto;
  overflow-y: visible;
}

.stepper-shell {
  padding: 0;
}

.stepper-body-shell {
  padding: 40px 68px 36px;
}

.stepper-panel {
  border: 1px solid #ebebeb;
  border-radius: 8px;
  background: #fff;
}

/* md/sm breakpoints: show one step per row */
@media (max-width: 960px) {
  .stepper-nav {
    display: grid;
    grid-template-columns: 1fr;
    gap: 2px;
    padding: 8px 0;
    overflow-x: visible;
  }
  
  .stepper-nav-item {
    width: 100%;
    text-align: left;
    justify-content: flex-start;
  }

  .stepper-nav-item .stepper-nav-inner {
    width: 100%;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .stepper-nav-label {
    text-align: left;
  }
}

@media (max-width: 959px) {
  .stepper-body-shell {
    padding: 32px 24px 24px;
  }
}

.stepper-nav-item {
  flex: 1 1 0;
  min-width: 0;
  border: none;
  background: transparent;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  min-height: 48px;
  padding: 10px 12px;
  font: inherit;
  text-align: center;
  transition:
    color 0.15s ease,
    opacity 0.15s ease;
  overflow: visible;
}

.stepper-nav-item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.stepper-nav-item:disabled {
  cursor: not-allowed;
  opacity: 1;
}

.stepper-nav-item--past .stepper-nav-label {
  color: #283843;
  font-weight: 500;
}

.stepper-nav-item--active .stepper-nav-label {
  color: #283843;
  font-weight: 600;
}

.stepper-nav-item--future .stepper-nav-label {
  color: #9aa0a6;
  font-weight: 400;
}

.stepper-nav-item--future:disabled .stepper-nav-label {
  color: #b0b8bf;
}

.stepper-nav-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: nowrap;
  min-width: 0;
  white-space: nowrap; /* Keep label and check icon on one line. */
}

.stepper-nav-label {
  font-size: 14px;
  line-height: 1.3;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.step-section-header {
  margin-top: 12px;
  margin-bottom: 16px;
}

.step-section-title {
  color: #283843;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 0.01em;
}

.step-section-description {
  margin-top: 4px;
  color: #6f7780;
  font-size: 14px;
  line-height: 1.35;
}

.stepper-nav-item--active {
  box-shadow: none;
  border-radius: 0;
}

.stepper-nav-item--active::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 0;
  height: 4px;
  background: var(--brand-accent);
  border-radius: 6px 6px 0 0;
}

.stepper-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  flex-shrink: 0;
}

.stepper-check--active {
  background-color: var(--brand-accent);
  color: #fff;
}

.stepper-check--past {
  background-color: #cfd4d9;
  color: #fff;
}

.stepper-check :deep(.v-icon) {
  color: inherit;
  opacity: 1;
}
</style>
