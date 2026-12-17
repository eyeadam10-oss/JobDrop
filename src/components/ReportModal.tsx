import { useState, type FormEvent } from 'react';
import { Flag, Send, X } from 'lucide-react';
import type { ComplaintReport, ReportTarget } from '../types';

const INPUT_CLASS = 'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20';
const REASONS = ['Spam / off-topic', 'Harassment or unsafe behavior', 'Misleading information', 'Policy violation', 'Other'];

interface Props {
  targetName: string;
  onClose: () => void;
  onSubmit: (report: Omit<ComplaintReport, 'id' | 'status' | 'createdAt'>) => void;
}

export default function ReportModal({ targetName: initialTargetName, onClose, onSubmit }: Props) {
  const [target, setTarget] = useState<ReportTarget>('worker');
  const [targetName, setTargetName] = useState(initialTargetName);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!targetName.trim() || details.trim().length < 10) {
      setError('Add who the report concerns and at least 10 characters of detail.');
      return;
    }
    onSubmit({ target, targetName: targetName.trim(), reason, details: details.trim() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Report an issue or complaint">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400"><Flag className="h-4 w-4" /> Report / Complaint</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Help us review an issue</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close report form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-5 px-5 py-6 sm:px-6">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">What are you reporting?</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTarget('worker')} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ring-1 transition ${target === 'worker' ? 'bg-teal-700 text-white ring-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500' : 'bg-white text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600'}`}>Reporting a Worker</button>
              <button type="button" onClick={() => setTarget('customer')} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ring-1 transition ${target === 'customer' ? 'bg-teal-700 text-white ring-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500' : 'bg-white text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600'}`}>Reporting a Customer</button>
            </div>
          </div>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Name or post involved <span className="text-red-500">*</span></span><input value={targetName} onChange={(event) => setTargetName(event.target.value)} placeholder="Name, business, or advert title" className={INPUT_CLASS} /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Reason</span><select value={reason} onChange={(event) => setReason(event.target.value)} className={INPUT_CLASS}>{REASONS.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">What happened? <span className="text-red-500">*</span></span><textarea value={details} onChange={(event) => setDetails(event.target.value)} rows={5} placeholder="Share enough detail for the team to understand and review the issue." className={INPUT_CLASS} /></label>
          {error && <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
          <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"><Send className="h-4 w-4" /> Submit Report</button>
        </form>
      </div>
    </div>
  );
}
