<template>
  <div class="page-bg">
    <v-container class="py-8 page-shell">
      <v-row class="mb-6" align="center" justify="space-between">
        <v-col cols="12" md="9">
          <div class="hero-card reveal-1">
            <div class="eyebrow">Builder Workspace</div>
            <h1 class="hero-title">Integrated Form Renderer</h1>
            <p class="hero-subtitle">
              Build, preview, and submit payloads from one unified workflow.
            </p>
            <div class="hero-meta">
              <v-chip size="small" variant="flat" color="primary" class="hero-chip">
                {{ appliedConfig.fields.length }} Fields
              </v-chip>
              <v-chip size="small" variant="flat" color="teal" class="hero-chip">
                {{ appliedConfig.sections.length }} Sections
              </v-chip>
            </div>
          </div>
        </v-col>
      </v-row>

      <div class="panel-wrap reveal-2">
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
      </div>

      <v-row class="mt-6" dense>
        <v-col cols="12" lg="7" class="reveal-3">
          <div class="panel-wrap panel-wrap--soft">
            <FormRenderer
              :fields="appliedConfig.fields"
              :sections="appliedConfig.sections"
              :initial-payload="appliedConfig.submission_create_request.payload"
              submit-button-text="Submit"
              reset-button-text="Reset"
              @submit="handleSubmit"
              @payload-update="handlePayloadUpdate"
            />
          </div>
        </v-col>
        <v-col cols="12" lg="5" class="reveal-4">
          <div class="viewer-head">
            <h2 class="text-h6 mb-0">Payload Preview</h2>
            <span class="viewer-caption">Live values from visible fields</span>
          </div>
          <div class="panel-wrap panel-wrap--soft">
            <FormViewer
              :fields="appliedConfig.fields"
              :sections="appliedConfig.sections"
              :payload="livePayload"
            />
          </div>
        </v-col>
      </v-row>

      <v-card rounded="xl" class="mt-6 pa-4 submitted-card reveal-5" elevation="0">
        <div class="submitted-head">
          <h3 class="text-subtitle-1 font-weight-bold mb-0">Last Submitted Payload</h3>
        </div>
        <pre class="payload-preview">{{ JSON.stringify(lastSubmittedPayload, null, 2) }}</pre>
      </v-card>
    </v-container>
  </div>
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
.page-bg {
  min-height: 100%;
  background:
    radial-gradient(circle at 0% 0%, rgba(11, 114, 133, 0.14), transparent 32%),
    radial-gradient(circle at 95% 8%, rgba(230, 126, 34, 0.12), transparent 30%),
    linear-gradient(180deg, #f8fbfc 0%, #f3f7fa 100%);
}

.page-shell {
  max-width: 1240px;
}

.hero-card {
  border: 1px solid #d6e6ec;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96), rgba(244, 252, 255, 0.9));
  box-shadow: 0 18px 40px rgba(16, 63, 86, 0.08);
  padding: 24px;
}

.eyebrow {
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 12px;
  font-weight: 700;
  color: #4b6776;
  margin-bottom: 10px;
}

.hero-title {
  margin: 0;
  color: #1c2f3f;
  font-size: clamp(1.65rem, 2.6vw, 2.25rem);
  line-height: 1.15;
  font-weight: 800;
}

.hero-subtitle {
  margin: 12px 0 0;
  color: #516474;
  font-size: 1rem;
  max-width: 64ch;
}

.hero-meta {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-chip {
  font-weight: 600;
}

.panel-wrap {
  border-radius: 16px;
  overflow: hidden;
}

.panel-wrap--soft {
  border: 1px solid #dbe8ee;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(2px);
}

.viewer-head {
  margin-bottom: 10px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.viewer-caption {
  color: #6a7f8f;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.submitted-card {
  border: 1px solid #d6e4ea;
  background: #fcfdff;
}

.submitted-head {
  padding-bottom: 8px;
  border-bottom: 1px dashed #d0dce3;
  margin-bottom: 10px;
}

.payload-preview {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
  line-height: 1.5;
  color: #263848;
  max-height: 280px;
  overflow: auto;
  font-family: "IBM Plex Mono", "Consolas", "Menlo", monospace;
}

.reveal-1,
.reveal-2,
.reveal-3,
.reveal-4,
.reveal-5 {
  opacity: 0;
  transform: translateY(14px);
  animation: riseIn 0.55s ease forwards;
}

.reveal-2 {
  animation-delay: 0.08s;
}

.reveal-3 {
  animation-delay: 0.14s;
}

.reveal-4 {
  animation-delay: 0.18s;
}

.reveal-5 {
  animation-delay: 0.24s;
}

@keyframes riseIn {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 960px) {
  .hero-card {
    padding: 18px;
  }

  .viewer-head {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
