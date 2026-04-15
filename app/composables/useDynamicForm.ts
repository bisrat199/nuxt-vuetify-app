export type DynamicFieldType =
  | 'text'
  | 'string'
  | 'email'
  | 'phone'
  | 'number'
  | 'integer'
  | 'decimal'
  | 'date'
  | 'datetime'
  | 'enum'
  | 'multi_enum'
  | 'boolean';

export type DynamicFieldConstraint = {
  required?: boolean;
  min?: number;
  max?: number;
  min_length?: number;
  max_length?: number;
  pattern?: string;
  enum?: string[];
  enum_labels?: Record<string, string>;
};

export type DynamicFieldCondition = {
  field: string;
  equals?: unknown;
  not_equals?: unknown;
  in?: unknown[];
  not_in?: unknown[];
};

export type DynamicFieldDefinition = {
  key: string;
  label: string;
  type: DynamicFieldType;
  placeholder?: string;
  help_text?: string;
  readonly?: boolean;
  constraints?: DynamicFieldConstraint;
  visible_if?: DynamicFieldCondition;
  enabled_if?: DynamicFieldCondition;
  required_if?: DynamicFieldCondition;
};

type FieldModel = Record<string, unknown>;
type ValidationRule = (value: unknown) => true | string;

const isEmpty = (value: unknown): boolean => {
  if (value === null || value === undefined || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  return false;
};

const evaluateCondition = (condition: DynamicFieldCondition | undefined, model: FieldModel): boolean => {
  if (!condition) return true;
  const value = model[condition.field];

  if (Object.prototype.hasOwnProperty.call(condition, 'equals')) {
    return value === condition.equals;
  }
  if (Object.prototype.hasOwnProperty.call(condition, 'not_equals')) {
    return value !== condition.not_equals;
  }
  if (Array.isArray(condition.in)) {
    return condition.in.includes(value);
  }
  if (Array.isArray(condition.not_in)) {
    return !condition.not_in.includes(value);
  }

  return true;
};

const initialValueByType = (field: DynamicFieldDefinition): unknown => {
  if (field.type === 'boolean') return false;
  if (field.type === 'multi_enum') return [];
  if (field.type === 'number' || field.type === 'integer' || field.type === 'decimal') return null;
  return '';
};

export const useDynamicForm = () => {
  const supportedTypes = new Set<DynamicFieldType>([
    'text',
    'string',
    'email',
    'phone',
    'number',
    'integer',
    'decimal',
    'date',
    'datetime',
    'enum',
    'multi_enum',
    'boolean',
  ]);

  const createInitialModel = (fields: DynamicFieldDefinition[]): FieldModel => {
    const model: FieldModel = {};
    for (const field of fields) {
      model[field.key] = initialValueByType(field);
    }
    return model;
  };

  const isFieldVisible = (field: DynamicFieldDefinition, model: FieldModel): boolean => {
    return evaluateCondition(field.visible_if, model);
  };

  const isFieldEnabled = (field: DynamicFieldDefinition, model: FieldModel): boolean => {
    if (field.readonly) return false;
    return evaluateCondition(field.enabled_if, model);
  };

  const isFieldRequired = (field: DynamicFieldDefinition, model: FieldModel): boolean => {
    const isRequired = field.constraints?.required === true;
    if (!isRequired) return false;
    return evaluateCondition(field.required_if, model);
  };

  const createRules = (field: DynamicFieldDefinition, model: FieldModel): ValidationRule[] => {
    const rules: ValidationRule[] = [];

    if (isFieldRequired(field, model)) {
      rules.push((value) => !isEmpty(value) || `${field.label} is required`);
    }

    const minLength = field.constraints?.min_length;
    if (typeof minLength === 'number') {
      rules.push((value) => isEmpty(value) || String(value).length >= minLength || `${field.label} must be at least ${minLength} characters`);
    }

    const maxLength = field.constraints?.max_length;
    if (typeof maxLength === 'number') {
      rules.push((value) => isEmpty(value) || String(value).length <= maxLength || `${field.label} must be at most ${maxLength} characters`);
    }

    const min = field.constraints?.min;
    if (typeof min === 'number') {
      rules.push((value) => {
        if (isEmpty(value)) return true;
        const n = Number(value);
        return (!Number.isNaN(n) && n >= min) || `${field.label} must be >= ${min}`;
      });
    }

    const max = field.constraints?.max;
    if (typeof max === 'number') {
      rules.push((value) => {
        if (isEmpty(value)) return true;
        const n = Number(value);
        return (!Number.isNaN(n) && n <= max) || `${field.label} must be <= ${max}`;
      });
    }

    if (field.type === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      rules.push((value) => isEmpty(value) || emailRegex.test(String(value)) || 'Enter a valid email');
    }

    const pattern = field.constraints?.pattern;
    if (pattern) {
      const regex = new RegExp(pattern);
      rules.push((value) => isEmpty(value) || regex.test(String(value)) || `${field.label} format is invalid`);
    }

    return rules;
  };

  return {
    supportedTypes,
    createInitialModel,
    isFieldVisible,
    isFieldEnabled,
    isFieldRequired,
    createRules,
  };
};
