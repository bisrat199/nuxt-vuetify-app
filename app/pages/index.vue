<template>
  <v-container class="py-8 page-shell">
    <v-row class="mb-6" align="center" justify="space-between">
      <v-col cols="12" md="9">
        <h1 class="text-h4 font-weight-bold mb-2">Integrated Form Renderer</h1>
        <p class="text-body-1 text-medium-emphasis mb-0">
          The form renderer, viewer, and JSON playground are now integrated into this Nuxt page.
        </p>
      </v-col>
    </v-row>

    <SchemaJsonPlaygroundPanel
      v-model:json-text="jsonText"
      panel-title="JSON Schema Playground"
      sample-filename="sample.schema.json"
      :parse-error="parseError"
      :shape-warning="shapeWarning"
      :reset-disabled="resetDisabled"
      @render="handleRenderFromJson"
      @reset="handleResetJson"
    />

    <v-row class="mt-6" dense>
      <v-col cols="12" lg="7">
        <FormRenderer
          :fields="appliedConfig.fields"
          :sections="appliedConfig.sections"
          :initial-payload="appliedConfig.submission_create_request.payload"
          submit-button-text="Submit"
          reset-button-text="Reset"
          @submit="handleSubmit"
          @payload-update="handlePayloadUpdate"
        />
      </v-col>
      <v-col cols="12" lg="5">
        <h2 class="text-h6 mb-3">Payload Preview</h2>
        <FormViewer
          :fields="appliedConfig.fields"
          :sections="appliedConfig.sections"
          :payload="livePayload"
        />
      </v-col>
    </v-row>

    <v-card rounded="lg" class="mt-6 pa-4">
      <h3 class="text-subtitle-1 font-weight-bold mb-2">Last Submitted Payload</h3>
      <pre class="payload-preview">{{ JSON.stringify(lastSubmittedPayload, null, 2) }}</pre>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
import type { DynamicFieldDefinition } from '@/composables/useDynamicForm';
import FormRenderer from '~/components/formRenderer/index.vue';
import FormViewer from '~/components/formRenderer/FormViewer.vue';
import SchemaJsonPlaygroundPanel from '~/components/formRenderer/SchemaJsonPlaygroundPanel.vue';

type LayoutSectionField = { key: string; span?: number };
type LayoutSection = { title: string; description?: string; fields: (string | LayoutSectionField)[]; columns?: number };
type FormDocument = {
  fields: DynamicFieldDefinition[];
  sections: LayoutSection[];
  submission_create_request: {
    payload: Record<string, unknown>;
  };
};

const sampleDocument: FormDocument = {
  fields: [
    {
      key: 'full_name',
      label: 'Full Name',
      type: 'string',
      placeholder: 'Enter full name',
      constraints: { required: true, min_length: 3 },
    },
    {
      key: 'email',
      label: 'Email',
      type: 'email',
      placeholder: 'name@example.com',
      constraints: { required: true },
    },
    {
      key: 'preferred_contact',
      label: 'Preferred Contact',
      type: 'enum',
      constraints: {
        required: true,
        enum: ['email', 'phone'],
        enum_labels: { email: 'Email', phone: 'Phone' },
      },
    },
    {
      key: 'phone',
      label: 'Phone Number',
      type: 'phone',
      placeholder: '+251 9xx xxx xxx',
      constraints: { required: true, min_length: 9 },
      visible_if: { field: 'preferred_contact', equals: 'phone' },
    },
    {
      key: 'subscribe',
      label: 'Subscribe to updates',
      type: 'boolean',
    },
    {
      key: 'interests',
      label: 'Interests',
      type: 'multi_enum',
      constraints: {
        enum: ['product_updates', 'security', 'events'],
        enum_labels: {
          product_updates: 'Product Updates',
          security: 'Security',
          events: 'Events',
        },
      },
      enabled_if: { field: 'subscribe', equals: true },
    },
    {
      key: 'notes',
      label: 'Notes',
      type: 'text',
      placeholder: 'Any extra details...',
      constraints: { max_length: 400 },
    },
  ],
  sections: [
    {
      title: 'Step 1: Contact',
      description: 'Enter basic contact details.',
      fields: ['full_name', 'email', 'preferred_contact', 'phone'],
      columns: 2,
    },
    {
      title: 'Step 2: Preferences',
      description: 'Set your options and notes.',
      fields: ['subscribe', 'interests', 'notes'],
      columns: 2,
    },
  ],
  submission_create_request: {
    payload: {
      preferred_contact: 'email',
      subscribe: true,
      interests: ['product_updates'],
    },
  },
};

const sampleJson = JSON.stringify(sampleDocument, null, 2);
const jsonText = ref(sampleJson);
const parseError = ref<string | null>(null);
const shapeWarning = ref<string | null>(null);
const appliedConfig = ref<FormDocument>(structuredClone(sampleDocument));
const livePayload = ref<Record<string, unknown>>(structuredClone(sampleDocument.submission_create_request.payload));
const lastSubmittedPayload = ref<Record<string, unknown>>({});

const resetDisabled = computed(() => jsonText.value === sampleJson);

const isValidDocument = (data: unknown): data is FormDocument => {
  if (!data || typeof data !== 'object') return false;
  const doc = data as Partial<FormDocument>;
  return (
    Array.isArray(doc.fields) &&
    Array.isArray(doc.sections) &&
    typeof doc.submission_create_request === 'object' &&
    doc.submission_create_request !== null &&
    typeof doc.submission_create_request.payload === 'object' &&
    doc.submission_create_request.payload !== null
  );
};

const handleRenderFromJson = () => {
  parseError.value = null;
  shapeWarning.value = null;

  try {
    const parsed = JSON.parse(jsonText.value) as unknown;
    if (!isValidDocument(parsed)) {
      shapeWarning.value = 'Expected keys: fields[], sections[], submission_create_request.payload.';
      return;
    }

    appliedConfig.value = structuredClone(parsed);
    livePayload.value = structuredClone(parsed.submission_create_request.payload);
  } catch (error) {
    parseError.value = error instanceof Error ? error.message : 'Invalid JSON';
  }
};

const handleResetJson = () => {
  jsonText.value = sampleJson;
  appliedConfig.value = structuredClone(sampleDocument);
  livePayload.value = structuredClone(sampleDocument.submission_create_request.payload);
  lastSubmittedPayload.value = {};
  parseError.value = null;
  shapeWarning.value = null;
};

const handlePayloadUpdate = (payload: Record<string, unknown>) => {
  livePayload.value = payload;
};

const handleSubmit = (payload: Record<string, unknown>) => {
  lastSubmittedPayload.value = payload;
};
</script>

<style scoped>
.page-shell {
  max-width: 1240px;
}

.payload-preview {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
}
</style>
