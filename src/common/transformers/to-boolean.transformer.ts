import { Transform, TransformFnParams } from 'class-transformer';

export function toBoolean(): PropertyDecorator {
  return Transform(({ value }: TransformFnParams) => {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }

    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return true;
      if (normalized === 'false' || normalized === '0') return false;
    }

    return value;
  });
}