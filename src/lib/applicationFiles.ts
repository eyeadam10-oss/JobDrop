// CV and cover letter files, kept in the private "applications" storage bucket (supabase/007_payments.sql).
// Only the applicant, the employer they applied to and admins can open a file.
import { supabase } from './supabase';
import { randomId } from './utils';

export const APPLICATIONS_BUCKET = 'applications';
export const MAX_APPLICATION_FILE_MB = 5;

const FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

/** Why a file can't be used, or '' when it can. */
export function checkApplicationFile(file: File): string {
  if (!FILE_TYPES[extensionOf(file.name)]) return 'Choose a PDF or Word file (.pdf, .doc or .docx).';
  if (file.size > MAX_APPLICATION_FILE_MB * 1024 * 1024) return `Choose a file of up to ${MAX_APPLICATION_FILE_MB} MB.`;
  if (file.size === 0) return 'That file is empty.';
  return '';
}

/** Uploads into the applicant's own folder and returns where the file was put. */
export async function uploadApplicationFile(userId: string, file: File): Promise<string> {
  const problem = checkApplicationFile(file);
  if (problem) throw new Error(problem);
  const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-80);
  const path = `${userId}/${randomId()}-${safeName}`;
  const { error } = await supabase.storage
    .from(APPLICATIONS_BUCKET)
    .upload(path, file, { contentType: FILE_TYPES[extensionOf(file.name)], upsert: false });
  if (error) {
    throw new Error(/bucket not found/i.test(error.message) ? 'File uploads are not switched on yet. Paste a short CV summary instead.' : `Your file could not be uploaded: ${error.message}`);
  }
  return path;
}

/** Best effort: used when an application could not be sent after its files were uploaded. */
export async function removeApplicationFiles(paths: string[]): Promise<void> {
  if (paths.length > 0) await supabase.storage.from(APPLICATIONS_BUCKET).remove(paths);
}

/** A short-lived private link that downloads the file under its original name. */
export async function applicationFileUrl(path: string, fileName: string | undefined): Promise<string> {
  const { data, error } = await supabase.storage.from(APPLICATIONS_BUCKET).createSignedUrl(path, 60 * 60, { download: fileName || true });
  if (error || !data) throw new Error('This file could not be opened. It may have been removed.');
  return data.signedUrl;
}
