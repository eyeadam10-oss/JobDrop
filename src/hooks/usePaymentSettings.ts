import { useCallback, useEffect, useState } from 'react';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { FREE_POSTING, type PaymentSettings } from '@/lib/payments';
import { supabase } from '@/lib/supabase';

interface SettingsRow {
  payments_enabled: boolean;
  quick_job_fee: number | string;
  job_advert_fee: number | string;
}

const toSettings = (row: SettingsRow): PaymentSettings => ({
  enabled: row.payments_enabled,
  quickJobFee: Number(row.quick_job_fee),
  jobAdvertFee: Number(row.job_advert_fee),
});

/**
 * Whether posting costs money (Admin Control → Payments). Posting stays free while the
 * settings load, if they fail to load, or if supabase/005_payments.sql has not been run.
 */
export function usePaymentSettings() {
  const [settings, setSettings] = useState<PaymentSettings>(FREE_POSTING);
  const [setUp, setSetUp] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('site_settings').select('payments_enabled, quick_job_fee, job_advert_fee').maybeSingle();
    setLoaded(true);
    if (error) {
      if (NOT_SET_UP_CODES.has(error.code)) setSetUp(false);
      return;
    }
    setSetUp(true);
    if (data) setSettings(toSettings(data as SettingsRow));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Admins only (the database refuses anyone else). */
  const save = async (next: PaymentSettings) => {
    const { data, error } = await supabase
      .from('site_settings')
      .update({ payments_enabled: next.enabled, quick_job_fee: next.quickJobFee, job_advert_fee: next.jobAdvertFee })
      .eq('id', true)
      .select('payments_enabled, quick_job_fee, job_advert_fee');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) throw new Error('The payment settings could not be saved. Only admins can change them.');
    setSettings(toSettings(data[0] as SettingsRow));
  };

  return { settings, setUp, loaded, save, reload: load };
}

export type PaymentSettingsApi = ReturnType<typeof usePaymentSettings>;
