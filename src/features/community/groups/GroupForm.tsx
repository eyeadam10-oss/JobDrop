import { useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import type { ChatGroup } from '@/types';
import { GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX } from './groupRules';

interface Props {
  /** The group being changed; leave out to start a new one. */
  group?: ChatGroup;
  /** The JobDrop team can make JobDrop rooms. */
  isAdmin: boolean;
  onSave: (name: string, description: string, official: boolean) => Promise<void>;
  onCancel: () => void;
}

/** Start a group, or change a group's name and description. */
export default function GroupForm({ group, isAdmin, onSave, onCancel }: Props) {
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [official, setOfficial] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 3) return setError('Give the group a name of at least 3 characters.');
    setSaving(true);
    setError('');
    try {
      await onSave(trimmed, description.trim(), official);
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  };

  return (
    <section className="flex min-h-0 flex-col overflow-y-auto" aria-label={group ? 'Change group' : 'Start a group'}>
      <header className="flex items-center gap-3 border-b border-ink-200 px-4 py-3 dark:border-ink-800">
        <button type="button" onClick={onCancel} aria-label="Back to groups" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h2 className="text-sm font-bold text-ink-900 dark:text-white">{group ? `Change “${group.name}”` : 'Start a group'}</h2>
      </header>

      <form onSubmit={submit} noValidate className="space-y-4 p-4 sm:p-6">
        {!group && (
          <p className="text-sm text-ink-600 dark:text-ink-300">
            Any logged-in member can find, read and join your group. You can run up to 3 groups, and you can remove messages and people from them.
          </p>
        )}
        <Field label="Group name">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={GROUP_NAME_MAX}
            placeholder="e.g. Bristol electricians"
            className={inputClass}
            autoFocus
          />
        </Field>
        <Field label="What is it about? (optional)">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={GROUP_DESCRIPTION_MAX}
            rows={3}
            placeholder="e.g. Tips, jobs talk and help for electricians around Bristol."
            className={cx(inputClass, 'resize-none')}
          />
        </Field>
        {!group && isAdmin && (
          <label className="flex items-start gap-2.5 text-sm font-medium text-ink-800 dark:text-ink-200">
            <input type="checkbox" checked={official} onChange={(event) => setOfficial(event.target.checked)} className="mt-0.5 h-4 w-4 accent-accent-600" />
            <span>
              Make it a JobDrop room
              <span className="block text-xs font-normal text-ink-500 dark:text-ink-400">Shown first, marked as run by JobDrop, and only the JobDrop team can change it.</span>
            </span>
          </label>
        )}

        <FormError message={error} />

        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" disabled={saving} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-60')}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {group ? 'Save changes' : 'Start the group'}
          </button>
          <button type="button" onClick={onCancel} disabled={saving} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
