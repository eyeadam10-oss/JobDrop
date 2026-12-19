import { useState, type FormEvent } from 'react';
import {
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Images,
  Loader2,
  MapPin,
  PencilLine,
  Save,
  Sparkles,
  UserRound,
  Wrench,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RulesCard } from '@/components/ui/Rules';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { DAYS, MAX_PROFILE_TRADES, TRADES } from '@/constants';
import ListingPhotosField from '@/features/market/ListingPhotosField';
import { cx, errorMessage } from '@/lib/utils';
import type { ListingPhoto, MemberProfile, ProfileInput, Role } from '@/types';
import { MAX_PROFILE_PHOTOS, profilePhotoUrl } from './profilePhotos';
import { PROFILE_LIMITS, PROFILE_RULES, PROFILE_RULES_TITLE, TRAVEL_CHOICES, travelText } from './profileText';

interface Props {
  /** The saved profile; null only until profiles have loaded or if the database isn't set up. */
  profile: MemberProfile | null;
  loaded: boolean;
  notSetUp: boolean;
  onSave: (input: ProfileInput, photo: ListingPhoto | null, photos: ListingPhoto[]) => Promise<void>;
  onView: () => void;
}

type Errors = Partial<Record<'headline' | 'about' | 'trades' | 'area' | 'businessName' | 'form', string>>;

const saved = (path: string): ListingPhoto => ({ kind: 'saved', path });

const DESCRIPTIONS: Record<Role, string> = {
  worker:
    'Show customers and employers who you are, what you do and where you work. Members see it when they click your name in Chat, the Community and on your applications.',
  customer:
    'Let workers and job seekers know who they are dealing with. If you hire for a business, add its details: job seekers see them on your job adverts.',
  staff: 'How you appear to members when they click your name.',
};

/** Communication → My profile: every member's profile, with the parts that fit their role. */
export default function MyProfile({ profile, loaded, notSetUp, onSave, onView }: Props) {
  const { profile: account } = useAuth();
  // Kept here: saving reloads the profile, which starts the form again.
  const [justSaved, setJustSaved] = useState(false);
  const role = account?.role ?? 'customer';

  const header = <PageHeader eyebrow="Communication" eyebrowIcon={<UserRound />} title="My profile" description={DESCRIPTIONS[role]} />;

  if (notSetUp) {
    return (
      <div className="space-y-6">
        {header}
        <p className={cx(cardClass, 'p-5 text-sm text-ink-600 dark:text-ink-300')}>Profiles are not switched on yet. An admin needs to run supabase/013_member_profiles.sql in Supabase.</p>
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
  return (
    <div className="space-y-6">
      {header}
      <ProfileForm
        key={profile?.updatedAt ?? 'new'}
        role={role}
        profile={profile}
        onSave={onSave}
        onView={onView}
        justSaved={justSaved}
        setJustSaved={setJustSaved}
      />
    </div>
  );
}

interface FormProps {
  role: Role;
  profile: MemberProfile | null;
  onSave: Props['onSave'];
  onView: () => void;
  justSaved: boolean;
  setJustSaved: (saved: boolean) => void;
}

function ProfileForm({ role, profile, onSave, onView, justSaved, setJustSaved }: FormProps) {
  const isWorker = role === 'worker';
  const [isBusiness, setIsBusiness] = useState(profile?.isBusiness ?? false);
  const [businessName, setBusinessName] = useState(profile?.businessName ?? '');
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [about, setAbout] = useState(profile?.about ?? '');
  const [trades, setTrades] = useState<string[]>(profile?.trades ?? []);
  const [area, setArea] = useState(profile?.area ?? '');
  const [travelMiles, setTravelMiles] = useState<number | null>(profile?.travelMiles ?? null);
  const [days, setDays] = useState<string[]>(profile?.days ?? []);
  const [photo, setPhoto] = useState<ListingPhoto[]>(profile?.photoPath ? [saved(profile.photoPath)] : []);
  const [photos, setPhotos] = useState<ListingPhoto[]>((profile?.workPhotos ?? []).map(saved));
  const [visible, setVisible] = useState(profile?.visible ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const business = role === 'customer' && isBusiness;
  /** Workers and businesses can show their profile to everyone, and can be messaged from it. */
  const canGoPublic = isWorker || business;
  const unfinished = !profile?.completedAt;

  const toggleTrade = (trade: string) => {
    setErrors((current) => ({ ...current, trades: undefined }));
    if (trades.includes(trade)) return setTrades(trades.filter((item) => item !== trade));
    if (trades.length >= MAX_PROFILE_TRADES) return setErrors((current) => ({ ...current, trades: `Choose up to ${MAX_PROFILE_TRADES} trades. Untick one to pick another.` }));
    setTrades([...trades, trade]);
  };

  const toggleDay = (day: string) => setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : DAYS.filter((item) => item === day || current.includes(item))));

  const validate = (): Errors => {
    const found: Errors = {};
    if (business && !businessName.trim()) found.businessName = 'Enter your business name, or untick "I\'m hiring for a business".';
    if (businessName.trim().length > PROFILE_LIMITS.businessName) found.businessName = `Keep it to ${PROFILE_LIMITS.businessName} characters.`;
    if (headline.trim().length > PROFILE_LIMITS.headline) found.headline = `Keep it to ${PROFILE_LIMITS.headline} characters.`;
    if (about.trim().length > PROFILE_LIMITS.about) found.about = `Keep it to ${PROFILE_LIMITS.about.toLocaleString('en-GB')} characters.`;
    if (!area.trim()) found.area = 'Enter your town or area, e.g. Bristol, BS7.';
    else if (area.trim().length > PROFILE_LIMITS.area) found.area = `Keep it to ${PROFILE_LIMITS.area} characters.`;
    if (canGoPublic && visible && isWorker && trades.length === 0) found.trades = 'Choose at least one trade to show your profile to everyone.';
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
        {
          headline: role === 'customer' && !business ? '' : headline.trim(),
          about: about.trim(),
          trades: isWorker ? trades : [],
          area: area.trim(),
          travelMiles: isWorker ? travelMiles : null,
          days: isWorker ? days : [],
          visible: canGoPublic && visible,
          isBusiness: business,
          businessName: business ? businessName.trim() : '',
        },
        photo[0] ?? null,
        canGoPublic || role === 'staff' ? photos : [],
      );
      // The page reloads the profile and this form starts again from what was saved.
      setJustSaved(true);
    } catch (caught) {
      setErrors({ form: errorMessage(caught) });
    }
    setSaving(false);
  };

  const iconClass = 'h-4 w-4 text-accent-600 dark:text-accent-400';

  return (
    <>
      {justSaved ? (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Saved.
          <button type="button" onClick={onView} className="font-bold underline underline-offset-2">
            See your profile
          </button>
        </p>
      ) : (
        unfinished && (
          <p role="status" className="flex items-start gap-2 rounded-xl border border-accent-300 bg-accent-50 px-4 py-3 text-sm font-medium text-accent-900 dark:border-accent-500/40 dark:bg-accent-500/10 dark:text-accent-200">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
            Finish your profile so people can see who they&apos;re dealing with. It only takes a minute: add your area and a few words about yourself
            {isWorker ? ' and your trades' : role === 'customer' ? ' (or your business)' : ''}.
          </p>
        )
      )}
      {profile?.hiddenByAdmin && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
          The JobDrop team has hidden your profile, so only you can see it. Email jobdrop.work@gmail.com to find out why.
        </p>
      )}

      <RulesCard title={PROFILE_RULES_TITLE} subtitle="Please read these before you fill in your profile" rules={PROFILE_RULES} defaultOpen={unfinished} />

      <form onSubmit={save} noValidate className={cx(cardClass, 'space-y-6 p-5 sm:p-7')}>
        {role === 'customer' && (
          <CheckOption
            checked={isBusiness}
            onChange={setIsBusiness}
            icon={<Building2 className={iconClass} />}
            label="I'm hiring for a business"
            description="Add your business's name, what it does, its logo and photos. Job seekers see them on your job adverts."
          />
        )}

        {business && (
          <Field label="Business name" required icon={<Building2 className={iconClass} />} error={errors.businessName}>
            <input value={businessName} onChange={(event) => setBusinessName(event.target.value)} maxLength={PROFILE_LIMITS.businessName} placeholder="e.g. Greenway Market" className={inputClass} />
          </Field>
        )}

        <Field label={business ? 'Logo' : 'Profile photo'} group icon={<Camera className={iconClass} />} hint="optional">
          <ListingPhotosField
            photos={photo}
            onChange={setPhoto}
            photoUrl={profilePhotoUrl}
            max={1}
            showCover={false}
            hint={business ? 'Your logo, or a photo of your shop front.' : 'A clear, friendly photo of your face helps people trust you.'}
          />
        </Field>

        {(isWorker || business || role === 'staff') && (
          <Field label={business ? 'What does your business do?' : 'Headline'} icon={<Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />} hint="optional" error={errors.headline}>
            <input
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              maxLength={PROFILE_LIMITS.headline}
              placeholder={business ? 'e.g. Family-run grocery shop in Bristol' : isWorker ? "e.g. Reliable plumber, 10 years' experience" : 'e.g. Here to help'}
              className={inputClass}
            />
          </Field>
        )}

        {isWorker && (
          <Field label={`Your trades (up to ${MAX_PROFILE_TRADES})`} group icon={<Wrench className={iconClass} />} hint="needed to appear on Find a worker" error={errors.trades}>
            <div className="flex flex-wrap gap-2">
              {TRADES.map((trade) => (
                <Pill key={trade} active={trades.includes(trade)} onClick={() => toggleTrade(trade)}>
                  {trade}
                </Pill>
              ))}
            </div>
          </Field>
        )}

        <div className={cx('grid gap-5', isWorker && 'sm:grid-cols-2')}>
          <Field label={business ? 'Where is the business?' : 'Your area'} required icon={<MapPin className={iconClass} />} error={errors.area}>
            <input value={area} onChange={(event) => setArea(event.target.value)} maxLength={PROFILE_LIMITS.area} placeholder="e.g. Bristol, BS7" className={inputClass} />
          </Field>
          {isWorker && (
            <Field label="How far will you travel?" icon={<MapPin className={iconClass} />}>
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
          )}
        </div>

        {isWorker && (
          <Field label="Days you usually work" group icon={<CalendarDays className={iconClass} />} hint="optional">
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => (
                <Pill key={day} size="sm" active={days.includes(day)} onClick={() => toggleDay(day)}>
                  {day}
                </Pill>
              ))}
            </div>
          </Field>
        )}

        <Field label={business ? 'About the business' : 'About me'} icon={<PencilLine className={iconClass} />} hint="optional" error={errors.about}>
          <textarea
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            rows={6}
            maxLength={PROFILE_LIMITS.about}
            placeholder={
              business
                ? 'What the business does, how long it has been going, and what it is like to work there.'
                : isWorker
                  ? 'What work do you do, how long have you done it, and what are you good at? Mention qualifications or insurance if you have them.'
                  : 'A few words about yourself, e.g. "Busy parent in Bristol, often need help with the garden."'
            }
            className={cx(inputClass, 'resize-y')}
          />
          <span className="mt-1 block text-right text-[11px] text-ink-400">
            {about.length.toLocaleString('en-GB')} / {PROFILE_LIMITS.about.toLocaleString('en-GB')}
          </span>
        </Field>

        {(canGoPublic || role === 'staff') && (
          <Field label={isWorker ? 'Photos of your work' : 'Photos'} group icon={<Images className={iconClass} />} hint={`optional, up to ${MAX_PROFILE_PHOTOS}`}>
            <ListingPhotosField
              photos={photos}
              onChange={setPhotos}
              photoUrl={profilePhotoUrl}
              max={MAX_PROFILE_PHOTOS}
              showCover={false}
              hint={
                isWorker
                  ? 'Before-and-after photos work well. Only use photos of work you did yourself; the arrow moves a photo forward.'
                  : 'Your premises, your team at work or what you make. The arrow moves a photo forward.'
              }
            />
          </Field>
        )}

        {canGoPublic && (
          <CheckOption
            checked={visible}
            onChange={setVisible}
            icon={visible ? <Eye className={iconClass} /> : <EyeOff className="h-4 w-4 text-ink-400" />}
            label="Show my profile to everyone"
            description={
              isWorker
                ? 'Members can always see your profile. Tick this to also show it to visitors without an account and list you on Find a worker. Your phone number and email are never shown.'
                : 'Members can always see your profile. Tick this to also show it to visitors without an account, for example people reading your job adverts.'
            }
          />
        )}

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
    </>
  );
}
