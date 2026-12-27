import { z } from 'zod';
import { call, exec } from '@/lib/ubus';
import { uploadFile } from '@/lib/upload';

export const IMAGE_PATH = '/tmp/firmware.bin';

/** Upload the image to the router's RAM, reporting progress 0..1. */
export function uploadImage(file: File, onProgress: (fraction: number) => void): Promise<void> {
  return uploadFile(IMAGE_PATH, file, onProgress);
}

const validationSchema = z
  .object({
    valid: z.boolean(),
    forceable: z.boolean().optional(),
    allow_backup: z.boolean().optional(),
    tests: z.record(z.string(), z.boolean()).optional(),
  })
  .loose();
export type Validation = z.output<typeof validationSchema>;

export function validateImage(): Promise<Validation> {
  return call('system', 'validate_firmware_image', { path: IMAGE_PATH }, validationSchema);
}

const checkSchema = z.object({
  present: z.boolean(),
  size: z.number().optional(),
  sha256: z.string().optional(),
  test_ok: z.boolean().optional(),
  test_output: z.string().optional(),
});
export type Check = z.output<typeof checkSchema>;

export function checkImage(): Promise<Check> {
  return call('milkflint.upgrade', 'check', {}, checkSchema);
}

export function startUpgrade(keep: boolean, force: boolean): Promise<void> {
  return exec('milkflint.upgrade', 'start', { keep, force });
}

export function discardImage(): Promise<void> {
  return exec('milkflint.upgrade', 'discard');
}
