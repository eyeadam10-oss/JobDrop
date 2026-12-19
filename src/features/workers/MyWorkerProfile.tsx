import { useState, type FormEvent } from 'react';
import { CalendarDays, Camera, CheckCircle2, Eye, EyeOff, Images, Loader2, MapPin, PencilLine, Save, Sparkles, UserRound, Wrench } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RulesCard } from '@/components/ui/Rules';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { DAYS, MAX_PROFILE_TRADES, TRADES } from '@/constants';
import ListingPhotosField from '@/features/market/ListingPhotosField';
import { cx, errorMessage } from '@/lib/utils';
import type { ListingPhoto, WorkerProfile, WorkerProfileInput } from '@/types';
import { MAX_WORK_PHOTOS, workerPhotoUrl } from './workerPhotos';
import { PROFILE_LIMITS, PROFILE_RULES, PROFILE_RULES_TITLE, TRAVEL_CHOICES, travelText } from './workerText';

interface Props {
  /** The saved profile, or null before the first save. */
  profile: WorkerProfile | null;
  loaded: boolean;
  notSetUp: boolean;
  onSave: (input: WorkerProfileInput, photo: ListingPhoto | null, workPhotos: ListingPhoto[]) => Promise<void>;
  onView: () => void;
}

type Errors = Partial<Record<'headline' | 'about' | 'trades' | 'area' | 'form', string>>;

const saved = (path: string): ListingPhoto => ({ kind: 'saved', path });

/** Settings for Workers: the profile customers see on Find a worker. */
export default function MyWorkerProfile({ profile, loaded, notSetUp, onSave, onView }: Props) {
  // Kept here: saving reloads the profile, which starts the form again.
  const [justSaved, setJustSaved] = useState(false);

  if (notSetUp) {
    return (
      <div className="space-y-6">
        <Header />
        <p className={cx(cardClass, 'p-5 text-sm text-ink-600 dark:text-ink-300')}>
          Worker profiles are not switched on yet. An admin needs to run supabase/012_worker_profiles.sql in Supabase.
        </p>
      </div>
    );
  }
  if (!loaded) {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-sm text-ink-500 dark:text-ink-400">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading your profile…
      </p>
    );
  }
  return <ProfileForm key={profile?.updatedAt ?? 'new'} profile={profile} onSave={onSave} onView={onView} justSaved={justSaved} setJustSaved={setJustSaved} />;
}

function Header() {
  return (
    <PageHeader
      eyebrow="Quick Jobs"
      eyebrowIcon={<UserRound />}
      title="My worker profile"
      description="Show customers who you are, what you do and where you work. Once you tick Show my profile, it appears on Find a worker and customers can message you."
    />
  );
}

interface FormProps {
  profile: WorkerProfile | null;
  onSave: Props['onSave'];
  onView: () => void;
  justSaved: boolean;
  setJustSaved: (saved: boolean) => void;
}

function ProfileForm({ profile, onSave, onView, justSaved, setJustSaved }: FormProps) {
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [about, setAbout] = useState(profile?.about ?? '');
  const [trades, setTrades] = useState<string[]>(profile?.trades ?? []);
  const [area, setArea] = useState(profile?.area ?? '');
  const [travelMiles, setTravelMiles] = useState<number | null>(profile?.travelMiles ?? null);
  const [days, setDays] = useState<string[]>(profile?.days ?? []);
  const [photo, setPhoto] = useState<ListingPhoto[]>(profile?.photoPath ? [saved(profile.photoPath)] : []);
  const [workPhotos, setWorkPhotos] = useState<ListingPhoto[]>((profile?.workPhotos ?? []).map(saved));
  // New profiles start shown, so finishing the form is enough; the Worker can untick it.
  const [visible, setVisible] = useState(profile ? profile.visible : true);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const toggleTrade = (trade: string) => {
    setErrors((current) => ({ ...current, trades: undefined }));
    setTrades((current) => {
      if (current.includes(trade)) return current.filter((item) => item !== trade);
      if (current.length >= MAX_PROFILE_TRADES) {
        setErrors((now) => ({ ...now, trades: `Choose up to ${MAX_PROFILE_TRADES} trades. Untick one to pick another.` }));
        return current;
      }
      return [...current, trade];
    });
  };

  const toggleDay = (day: string) => setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : DAYS.filter((item) => item === day || current.includes(item))));

  const validate = (): Errors => {
    const found: Errors = {};
    if (headline.trim().length > PROFILE_LIMITS.headline) found.headline = `Keep it to ${PROFILE_LIMITS.headline} characters.`;
    if (about.trim().length > PROFILE_LIMITS.about) found.about = `Keep it to ${PROFILE_LIMITS.about.toLocaleString('en-GB')} characters.`;
    if (area.trim().length > PROFILE_LIMITS.area) found.area = `Keep it to ${PROFILE_LIMITS.area} characters.`;
    if (visible && trades.length === 0) found.trades = 'Choose at least one trade to show your profile.';
    if (visible && !area.trim()) found.area = 'Enter your area to show your profile, e.g. Bristol, BS7.';
    return found;
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setJustSaved(false);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSave(
        { headline: headline.trim(), about: about.trim(), trades, area: area.trim(), travelMiles, days, visible },
        photo[0] ?? null,
        workPhotos,
      );
      // The page reloads the profile and this form starts again from what was saved.
      setJustSaved(true);
    } catch (caught) {
      setErrors({ form: errorMessage(caught) });
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <Header />

      {justSaved && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Saved.
          <button type="button" onClick={onView} className="font-bold underline underline-offset-2">
            See your profile
          </button>
        </p>
      )}
      {profile?.hiddenByAdmin && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
          The JobDrop team has hidden your profile, so only you can see it. Email jobdrop.work@gmail.com to find out why.
        </p>
      )}

      <RulesCard title={PROFILE_RULES_TITLE} subtitle="Please read these before you show your profile" rules={PROFILE_RULES} defaultOpen={!profile} />

      <form onSubmit={save} noValidate className={cx(cardClass, 'space-y-6 p-5 sm:p-7')}>
        <Field label="Profile photo" group icon={<Camera className="h-4 w-4 text-accent-600 dark:text-accent-400" />} hint="optional">
          <ListingPhotosField
            photos={photo}
            onChange={setPhoto}
            photoUrl={workerPhotoUrl}
            max={1}
            showCover={false}
            hint="A clear, friendly photo of your face helps customers trust you."
          />
        </Field>

        <Field label="Headline" icon={<Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />} hint="optional" error={errors.headline}>
          <input
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            maxLength={PROFILE_LIMITS.headline}
            placeholder="e.g. Reliable plumber, 10 years' experience"
            className={inputClass}
          />
        </Field>

        <Field label={`Your trades (up to ${MAX_PROFILE_TRADES})`} group required icon={<Wrench className="h-4 w-4 text-accent-600 dark:text-accent-400" />} error={errors.trades}>
          <div className="flex flex-wrap gap-2">
            {TRADES.map((trade) => (
              <Pill key={trade} active={trades.includes(trade)} onClick={() => toggleTrade(trade)}>
                {trade}
              </Pill>
            ))}
          </div>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your area" required icon={<MapPin className="h-4 w-4 text-accent-600 dark:text-accent-400" />} error={errors.area}>
            <input
              value={area}
              onChange={(event) => setArea(event.target.value)}
              maxLength={PROFILE_LIMITS.area}
              placeholder="e.g. Bristol, BS7"
              className={inputClass}
            />
          </Field>
          <Field label="How far will you travel?" icon={<MapPin className="h-4 w-4 text-accent-600 dark:text-accent-400" />}>
            <select
              value={travelMiles === null ? '' : String(travelMiles)}
              onChange={(event) => setTravelMiles(event.target.value === '' ? null : Number(event.target.value))}
              className={inputClass}
            >
              {TRAVEL_CHOICES.map((miles) => (
                <option key={miles ?? 'none'} value={miles === null ? '' : String(miles)}>
                  {miles === null ? "I'd rather not say" : travelText(miles)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Days you usually work" group icon={<CalendarDays className="h-4 w-4 text-accent-600 dark:text-accent-400" />} hint="optional">
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <Pill key={day} size="sm" active={days.includes(day)} onClick={() => toggleDay(day)}>
                {day}
              </Pill>
            ))}
          </div>
        </Field>

        <Field label="About me" icon={<PencilLine className="h-4 w-4 text-accent-600 dark:text-accent-400" />} hint="optional" error={errors.about}>
          <textarea
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            rows={6}
            maxLength={PROFILE_LIMITS.about}
            placeholder="What work do you do, how long have you done it, and what are you good at? Mention qualifications or insurance if you have them."
            className={cx(inputClass, 'resize-y')}
          />
          <span className="mt-1 block text-right text-[11px] text-ink-400">
            {about.length.toLocaleString('en-GB')} / {PROFILE_LIMITS.about.toLocaleString('en-GB')}
          </span>
        </Field>

        <Field label="Photos of your work" group icon={<Images className="h-4 w-4 text-accent-600 dark:text-accent-400" />} hint={`up to ${MAX_WORK_PHOTOS}`}>
          <ListingPhotosField
            photos={workPhotos}
            onChange={setWorkPhotos}
            photoUrl={workerPhotoUrl}
            max={MAX_WORK_PHOTOS}
            showCover={false}
            hint="Before-and-after photos work well. Only use photos of work you did yourself; the arrow moves a photo forward."
          />
        </Field>

        <CheckOption
          checked={visible}
          onChange={setVisible}
          icon={visible ? <Eye className="h-4 w-4 text-accent-600 dark:text-accent-400" /> : <EyeOff className="h-4 w-4 text-ink-400" />}
          label="Show my profile"
          description="Anyone can see it on Find a worker, even without an account, and members can message you. Your phone number and email are never shown."
        />

        {errors.form && <FormError message={errors.form} />}

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {saving ? 'Saving…' : 'Save profile'}
          </button>
          {profile && (
            <button type="button" onClick={onView} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
              <Eye className="h-4 w-4" /> See my profile
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
