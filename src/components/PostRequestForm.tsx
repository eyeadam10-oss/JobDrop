import { useState } from 'react';
import { Sparkles, Send, CalendarDays, MapPin, MessageSquare, User } from 'lucide-react';
import {
  CHANNELS,
  TIMINGS,
  TRADES,
  TRADE_STYLES,
  type ContactChannel,
  type ServiceRequest,
  type Timing,
  type Trade,
} from '../types';

interface Props {
  onSubmit: (request: Omit<ServiceRequest, 'id' | 'status' | 'createdAt'>) => void;
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20 [color-scheme:light] dark:[color-scheme:dark]';

export default function PostRequestForm({ onSubmit }: Props) {
  const [trade, setTrade] = useState<Trade | ''>('');
  const [location, setLocation] = useState('');
  const [details, setDetails] = useState('');
  const [timing, setTiming] = useState<Timing | ''>('');
  const [timingDate, setTimingDate] = useState('');
  const [channels, setChannels] = useState<ContactChannel[]>([]);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggleChannel = (c: ContactChannel) => {
    setChannels((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!trade) e.trade = 'Pick a trade for the job.';
    if (!location.trim()) e.location = 'Add a postcode or area so pros can be matched locally.';
    if (details.trim().length < 10) e.details = 'Give a short summary (at least 10 characters).';
    if (!timing) e.timing = 'Choose when you need the work done.';
    if (timing === 'Specific Date' && !timingDate) e.timingDate = 'Pick the date you prefer.';
    if (channels.length === 0) e.channels = 'Select at least one way for the matchmaker to reach you.';
    if (!name.trim()) e.name = 'Add your name.';
    if (!contact.trim()) e.contact = 'Add the contact detail for your chosen channels.';
    return e;
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    onSubmit({
      trade: trade as Trade,
      location: location.trim(),
      details: details.trim(),
      timing: timing as Timing,
      timingDate: timing === 'Specific Date' ? timingDate : undefined,
      channels,
      name: name.trim(),
      contact: contact.trim(),
    });
    setTrade('');
    setLocation('');
    setDetails('');
    setTiming('');
    setTimingDate('');
    setChannels([]);
    setName('');
    setContact('');
    setErrors({});
  };

  const Err = ({ field }: { field: string }) =>
    errors[field] ? <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{errors[field]}</p> : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <section>
        <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
          <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" /> Trade / Category <span className="text-red-500">*</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {TRADES.map((t) => {
            const active = trade === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTrade(t)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ring-1 transition-all ${
                  active
                    ? 'bg-slate-900 text-white ring-slate-900 shadow-sm dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500'
                    : 'bg-white text-slate-700 ring-slate-300 hover:ring-teal-600 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600 dark:hover:ring-teal-400'
                }`}
              >
                <span aria-hidden>{TRADE_STYLES[t].icon}</span>
                {t}
              </button>
            );
          })}
        </div>
        <Err field="trade" />
      </section>

      <section>
        <label htmlFor="location" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
          <MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Location / Postcode or Area <span className="text-red-500">*</span>
        </label>
        <input
          id="location"
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Bristol, BS7"
          className={inputClass}
        />
        <Err field="location" />
      </section>

      <section>
        <label htmlFor="details" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
          <MessageSquare className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Job Summary &amp; Details <span className="text-red-500">*</span>
        </label>
        <textarea
          id="details"
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Describe the job — what needs doing, the size of the task, anything the pro should know."
          className={inputClass}
        />
        <Err field="details" />
      </section>

      <section>
        <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
          <CalendarDays className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Preferred Timing <span className="text-red-500">*</span>
        </span>
        <div className="flex flex-wrap gap-2">
          {TIMINGS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTiming(t)}
              className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition-all ${
                timing === t
                  ? 'bg-teal-700 text-white ring-teal-700 shadow-sm dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500'
                  : 'bg-white text-slate-700 ring-slate-300 hover:ring-teal-600 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600 dark:hover:ring-teal-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        {timing === 'Specific Date' && (
          <input
            type="date"
            value={timingDate}
            onChange={(e) => setTimingDate(e.target.value)}
            className={`${inputClass} mt-2 max-w-xs`}
          />
        )}
        <Err field="timing" />
        <Err field="timingDate" />
      </section>

      <section>
        <span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">
          Preferred Contact Channels <span className="text-red-500">*</span>
        </span>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => toggleChannel(c)}
              aria-pressed={channels.includes(c)}
              className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition-all ${
                channels.includes(c)
                  ? 'bg-amber-500 text-slate-900 ring-amber-500 shadow-sm dark:bg-amber-500 dark:text-slate-950 dark:ring-amber-500'
                  : 'bg-white text-slate-700 ring-slate-300 hover:ring-amber-500 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600 dark:hover:ring-amber-400'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <Err field="channels" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
            <User className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Your Name <span className="text-red-500">*</span>
          </label>
          <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya S." className={inputClass} />
          <Err field="name" />
        </div>
        <div>
          <label htmlFor="contact" className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">
            Contact Detail <span className="text-red-500">*</span>
          </label>
          <input
            id="contact"
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Phone, email, or WhatsApp number"
            className={inputClass}
          />
          <Err field="contact" />
        </div>
      </section>

      <button
        type="submit"
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 dark:focus:ring-teal-400 dark:focus:ring-offset-slate-900 sm:w-auto"
      >
        <Send className="h-4 w-4" /> Post Request
      </button>
    </form>
  );
}
