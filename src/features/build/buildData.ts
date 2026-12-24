// JobDrop Build ready-made products, personal offers and orders: loading them, the team's
// changes, photos and download files, and paying (see supabase/017_build_products.sql and
// POST /api/build-checkout in worker/index.ts).
import { useCallback, useEffect, useState } from 'react';
import { prepareImage } from '@/features/community/images';
import { LISTING_PHOTO_ACCEPT } from '@/features/market/marketPhotos';
import { NOT_SET_UP_CODES, rowsOf } from '@/lib/db';
import { callApi } from '@/lib/payments';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';
import type {
  BuildDownload,
  BuildNeed,
  BuildOffer,
  BuildOfferView,
  BuildOrder,
  BuildOrderStatus,
  BuildProduct,
  ListingPhoto,
  NewBuildProduct,
  Profile,
} from '@/types';

const PHOTOS_BUCKET = 'build';
const DOWNLOADS_BUCKET = 'build-downloads';

// ---- Rows ---------------------------------------------------------------

interface BuildProductRow {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: BuildNeed;
  price_pence: number;
  includes: string[] | null;
  photos: string[] | null;
  download_path: string | null;
  download_name: string | null;
  published: boolean;
  created_at: string;
  updated_at: string;
}

const PRODUCT_COLUMNS = 'id,title,summary,description,category,price_pence,includes,photos,download_path,download_name,published,created_at,updated_at';

const toBuildProduct = (row: BuildProductRow): BuildProduct => ({
  id: row.id,
  title: row.title,
  summary: row.summary,
  description: row.description,
  category: row.category,
  pricePence: row.price_pence,
  includes: row.includes ?? [],
  photos: row.photos ?? [],
  downloadPath: row.download_path,
  downloadName: row.download_name,
  published: row.published,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

interface BuildOrderRow {
  id: string;
  order_number: number;
  user_id: string | null;
  product_id: string | null;
  offer_id: string | null;
  title: string;
  photo: string | null;
  amount_pence: number;
  download_path: string | null;
  download_name: string | null;
  buyer_name: string;
  buyer_email: string;
  phone: string | null;
  status: BuildOrderStatus | 'pending';
  staff_note: string;
  created_at: string;
  paid_at: string | null;
}

export const ORDER_COLUMNS =
  'id,order_number,user_id,product_id,offer_id,title,photo,amount_pence,download_path,download_name,buyer_name,buyer_email,phone,status,staff_note,created_at,paid_at';

/** Paid orders only: an order still waiting for payment is not shown anywhere. */
export const toBuildOrders = (rows: BuildOrderRow[]): BuildOrder[] =>
  rows
    .filter((row): row is BuildOrderRow & { status: BuildOrderStatus } => row.status !== 'pending' && row.paid_at !== null)
    .map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      userId: row.user_id,
      productId: row.product_id,
      offerId: row.offer_id,
      title: row.title,
      photo: row.photo,
      amountPence: row.amount_pence,
      downloadPath: row.download_path,
      downloadName: row.download_name,
      buyerName: row.buyer_name,
      buyerEmail: row.buyer_email,
      phone: row.phone,
      status: row.status,
      staffNote: row.staff_note,
      createdAt: row.created_at,
      paidAt: row.paid_at,
    }));

export interface BuildOfferRow {
  id: string;
  request_id: string | null;
  product_id: string | null;
  title: string;
  details: string;
  price_pence: number;
  status: BuildOffer['status'];
  expires_at: string;
  created_at: string;
  paid_at: string | null;
}

export const OFFER_COLUMNS = 'id,request_id,product_id,title,details,price_pence,status,expires_at,created_at,paid_at';

export const toBuildOffer = (row: BuildOfferRow): BuildOffer => ({
  id: row.id,
  requestId: row.request_id,
  productId: row.product_id,
  title: row.title,
  details: row.details,
  pricePence: row.price_pence,
  status: row.status,
  expiresAt: row.expires_at,
  createdAt: row.created_at,
  paidAt: row.paid_at,
});

// ---- Photos and download files -----------------------------------------

/** The address a product photo can be shown from. Anyone can see them. */
export const buildPhotoUrl = (path: string) => supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;

async function uploadBuildPhoto(file: File): Promise<string> {
  if (!LISTING_PHOTO_ACCEPT.split(',').includes(file.type)) throw new Error(`"${file.name}" isn't a JPG, PNG or WebP photo.`);
  const image = await prepareImage(file);
  const path = `products/${randomId()}.${image.extension}`;
  const upload = await supabase.storage.from(PHOTOS_BUCKET).upload(path, image.blob, { contentType: image.contentType, upsert: false });
  if (upload.error) throw new Error(`A photo could not be uploaded: ${upload.error.message}`);
  return path;
}

const removeBuildPhotos = async (paths: string[]) => {
  if (paths.length > 0) await supabase.storage.from(PHOTOS_BUCKET).remove(paths);
};

/** The kinds of file a product can include, by ending. Keep in step with the bucket in supabase/017_build_products.sql. */
const DOWNLOAD_TYPES: Record<string, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12',
  xls: 'application/vnd.ms-excel',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  csv: 'text/csv',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  zip: 'application/zip',
};
export const DOWNLOAD_ACCEPT = Object.keys(DOWNLOAD_TYPES)
  .map((ending) => `.${ending}`)
  .join(',');
export const DOWNLOAD_MAX_BYTES = 20 * 1024 * 1024;

/** Uploads a file for buyers to download. Returns where it is kept and the name buyers see. */
async function uploadBuildDownload(file: File): Promise<{ path: string; name: string }> {
  const ending = file.name.split('.').pop()?.toLowerCase() ?? '';
  const contentType = DOWNLOAD_TYPES[ending];
  if (!contentType) throw new Error(`"${file.name}" can't be added. Use an Excel, OpenOffice, CSV, PDF, Word or ZIP file.`);
  if (file.size > DOWNLOAD_MAX_BYTES) throw new Error(`"${file.name}" is too big: files can be up to 20 MB.`);
  const name = file.name.replace(/[^\w.\- ()]+/g, '').replace(/\s+/g, ' ').trim().slice(-120) || `download.${ending}`;
  const path = `files/${randomId()}/${name.replace(/[^\w.-]+/g, '-')}`;
  const upload = await supabase.storage.from(DOWNLOADS_BUCKET).upload(path, file, { contentType, upsert: false });
  if (upload.error) throw new Error(`The file could not be uploaded: ${upload.error.message}`);
  return { path, name };
}

/** Opens a download the member has paid for (or, for the team, any product's file). */
export async function openBuildDownload(path: string, name: string): Promise<void> {
  const { data, error } = await supabase.storage.from(DOWNLOADS_BUCKET).createSignedUrl(path, 120, { download: name });
  if (error || !data?.signedUrl) throw new Error('The download could not be opened. Please try again, or email jobdrop.work@gmail.com.');
  window.location.assign(data.signedUrl);
}

// ---- Products -----------------------------------------------------------

const productWrite = (input: NewBuildProduct, photos: string[], download: { path: string; name: string } | null) => ({
  title: input.title,
  summary: input.summary,
  description: input.description,
  category: input.category,
  price_pence: input.pricePence,
  includes: input.includes,
  published: input.published,
  photos,
  download_path: download?.path ?? null,
  download_name: download?.name ?? null,
});

/** The ready-made products: the ones on show, or all of them for the JobDrop team. */
export function useBuildProducts(profile: Profile | null, ready: boolean) {
  const [products, setProducts] = useState<BuildProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const viewer = profile?.isAdmin ? 'admin' : profile ? 'member' : 'visitor';

  const reload = useCallback(async () => {
    const result = await supabase.from('build_products').select(PRODUCT_COLUMNS).order('created_at', { ascending: false }).limit(300);
    if (result.error && NOT_SET_UP_CODES.has(result.error.code)) {
      setNotSetUp(true);
    } else {
      try {
        setProducts(rowsOf<BuildProductRow>(result).map(toBuildProduct));
        setLoadError('');
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'unknown error');
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, viewer, reload]);

  /** Uploads the new photos, in order. Returns every path, and the ones just uploaded (to undo if saving fails). */
  const uploadPhotos = async (photos: ListingPhoto[]) => {
    const uploaded: string[] = [];
    try {
      const paths: string[] = [];
      for (const photo of photos) {
        if (photo.kind === 'saved') paths.push(photo.path);
        else {
          const path = await uploadBuildPhoto(photo.file);
          uploaded.push(path);
          paths.push(path);
        }
      }
      return { paths, uploaded };
    } catch (error) {
      void removeBuildPhotos(uploaded);
      throw error;
    }
  };

  /** The download to save. Old files are never deleted: people who bought them can still download them. */
  const prepareDownload = async (download: BuildDownload) =>
    download === null ? null : download.kind === 'saved' ? { path: download.path, name: download.name } : await uploadBuildDownload(download.file);

  const add = async (input: NewBuildProduct, photos: ListingPhoto[], download: BuildDownload) => {
    const file = await prepareDownload(download);
    const { paths, uploaded } = await uploadPhotos(photos);
    const result = await supabase.from('build_products').insert(productWrite(input, paths, file)).select(PRODUCT_COLUMNS);
    let rows: BuildProductRow[];
    try {
      rows = rowsOf<BuildProductRow>(result);
      if (rows.length === 0) throw new Error('Only the JobDrop team can add products.');
    } catch (error) {
      void removeBuildPhotos(uploaded);
      throw error;
    }
    setProducts((current) => [toBuildProduct(rows[0]), ...current]);
  };

  const update = async (id: string, input: NewBuildProduct, photos: ListingPhoto[], download: BuildDownload) => {
    const before = products.find((product) => product.id === id);
    const file = await prepareDownload(download);
    const { paths, uploaded } = await uploadPhotos(photos);
    let rows: BuildProductRow[];
    try {
      rows = rowsOf<BuildProductRow>(await supabase.from('build_products').update(productWrite(input, paths, file)).eq('id', id).select(PRODUCT_COLUMNS));
      if (rows.length === 0) throw new Error('Only the JobDrop team can change products.');
    } catch (error) {
      void removeBuildPhotos(uploaded);
      throw error;
    }
    const updated = toBuildProduct(rows[0]);
    setProducts((current) => current.map((product) => (product.id === id ? updated : product)));
    // Photos no longer used can go. (Past orders keep only the cover photo's path; a missing photo just shows an icon.)
    if (before) void removeBuildPhotos(before.photos.filter((path) => !paths.includes(path)));
  };

  const setPublished = async (id: string, published: boolean) => {
    const rows = rowsOf<BuildProductRow>(await supabase.from('build_products').update({ published }).eq('id', id).select(PRODUCT_COLUMNS));
    if (rows.length === 0) throw new Error('Only the JobDrop team can change products.');
    const updated = toBuildProduct(rows[0]);
    setProducts((current) => current.map((product) => (product.id === id ? updated : product)));
  };

  const remove = async (id: string) => {
    const deleted = rowsOf<{ id: string; photos: string[] | null }>(await supabase.from('build_products').delete().eq('id', id).select('id,photos'));
    if (deleted.length === 0) throw new Error('Only the JobDrop team can remove products.');
    setProducts((current) => current.filter((product) => product.id !== id));
    void removeBuildPhotos(deleted[0].photos ?? []);
  };

  return { products, loaded, notSetUp, loadError, reload, add, update, setPublished, remove };
}

export type BuildProductsApi = ReturnType<typeof useBuildProducts>;

// ---- Buying -------------------------------------------------------------

/** Sends the member to Stripe's payment page for a product or a personal offer. */
export async function startBuildCheckout(target: { productId: string } | { offerId: string }, consent: boolean): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please log in to buy from JobDrop Build.');
  const { url } = await callApi<{ url: string }>('/api/build-checkout', { ...target, consent }, token);
  window.location.assign(url);
}

export interface BuildPaymentResult {
  status: 'paid' | 'already_recorded' | 'unpaid' | 'order_missing';
  orderId: string;
  orderNumber: number | null;
}

/** After Stripe sends the buyer back: checks the payment and records it. */
export const confirmBuildPayment = (sessionId: string) => callApi<BuildPaymentResult>('/api/build-confirm', { sessionId });

/** A personal offer, from its link. Null if there is no such offer. */
export async function loadBuildOffer(id: string): Promise<BuildOfferView | null> {
  const { data, error } = await supabase.rpc('build_offer_view', { p_offer: id });
  if (error) throw new Error(NOT_SET_UP_CODES.has(error.code) ? 'Personal offers are not switched on yet.' : error.message);
  if (!data) return null;
  const row = data as {
    id: string;
    title: string;
    details: string;
    price_pence: number;
    status: BuildOfferView['status'];
    expires_at: string;
    product: { id: string; title: string; category: BuildNeed; photos: string[] | null; download_name: string | null; published: boolean } | null;
  };
  return {
    id: row.id,
    title: row.title,
    details: row.details,
    pricePence: row.price_pence,
    status: row.status,
    expiresAt: row.expires_at,
    product: row.product
      ? {
          id: row.product.id,
          title: row.product.title,
          category: row.product.category,
          photos: row.product.photos ?? [],
          downloadName: row.product.download_name,
          published: row.product.published,
        }
      : null,
  };
}

/** The member's own JobDrop Build purchases. */
export function useMyBuildOrders(profile: Profile | null) {
  const [orders, setOrders] = useState<BuildOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const userId = profile?.id ?? null;

  const reload = useCallback(async () => {
    if (!userId) return;
    const result = await supabase.from('build_orders').select(ORDER_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }).limit(200);
    if (result.error && NOT_SET_UP_CODES.has(result.error.code)) {
      setNotSetUp(true);
    } else {
      try {
        setOrders(toBuildOrders(rowsOf<BuildOrderRow>(result)));
        setLoadError('');
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'unknown error');
      }
    }
    setLoaded(true);
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { orders, loaded, notSetUp, loadError, reload };
}

export type { BuildOrderRow };
