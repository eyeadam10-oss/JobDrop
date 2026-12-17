import { useEffect, useState } from 'react';
import { NEXT_STATUS } from '@/constants';
import {
  jobAdvertInsert,
  jobApplicationInsert,
  reportInsert,
  rowOf,
  rowsOf,
  serviceRequestInsert,
  toJobAdvert,
  toJobApplication,
  toReport,
  toServiceRequest,
  toSiteReview,
  toWorker,
  workerInsert,
  type JobAdvertRow,
  type JobApplicationRow,
  type ReportRow,
  type ServiceRequestRow,
  type SiteReviewRow,
  type WorkerRow,
} from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type {
  ComplaintReport,
  JobAdvert,
  JobApplication,
  NewComplaintReport,
  NewJobAdvert,
  NewJobApplication,
  NewServiceRequest,
  NewWorker,
  Profile,
  ReportStatus,
  ServiceRequest,
  SiteReview,
  Worker,
} from '@/types';

async function fetchAll<Row, Item>(table: string, toItem: (row: Row) => Item, newestFirst = true): Promise<Item[]> {
  const result = await supabase.from(table).select('*').order('created_at', { ascending: !newestFirst });
  return rowsOf<Row>(result).map(toItem);
}

/** Deletes one row and checks it was really deleted (row level security silently skips rows you may not delete). */
async function deleteRow(table: string, id: string, refusedMessage: string) {
  const deleted = rowsOf<{ id: string }>(await supabase.from(table).delete().eq('id', id).select('id'));
  if (deleted.length === 0) throw new Error(refusedMessage);
}

/**
 * All shared data, loaded from Supabase, and every change that can be made to it.
 * What loads depends on who is logged in: visitors get the two job lists; logged-in
 * users also get worker availability and their applications; admins also get reports and reviews.
 * Every change throws an Error with a readable message if it fails.
 */
export function useAppData(profile: Profile | null, authReady: boolean) {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [adverts, setAdverts] = useState<JobAdvert[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [reports, setReports] = useState<ComplaintReport[]>([]);
  /** Every site review, approved or not. Loaded for admins only. */
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  const userId = profile?.id ?? null;
  const isAdmin = profile?.isAdmin ?? false;

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [nextRequests, nextAdverts, nextWorkers, nextApplications, nextReports, nextReviews] = await Promise.all([
          fetchAll<ServiceRequestRow, ServiceRequest>('service_requests', toServiceRequest),
          fetchAll<JobAdvertRow, JobAdvert>('job_adverts', toJobAdvert),
          userId ? fetchAll<WorkerRow, Worker>('worker_availability', toWorker, false) : Promise.resolve([]),
          userId ? fetchAll<JobApplicationRow, JobApplication>('job_applications', toJobApplication, false) : Promise.resolve([]),
          isAdmin ? fetchAll<ReportRow, ComplaintReport>('reports', toReport) : Promise.resolve([]),
          // Site reviews need supabase/002_front_page.sql; until it is run, the list is just empty.
          isAdmin ? fetchAll<SiteReviewRow, SiteReview>('site_reviews', toSiteReview).catch(() => []) : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setRequests(nextRequests);
        setAdverts(nextAdverts);
        setWorkers(nextWorkers);
        setApplications(nextApplications);
        setReports(nextReports);
        setReviews(nextReviews);
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unknown error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, userId, isAdmin, reloadCount]);

  // LocalBridge

  const addRequest = async (input: NewServiceRequest): Promise<ServiceRequest> => {
    const row = rowOf<ServiceRequestRow>(await supabase.from('service_requests').insert(serviceRequestInsert(input)).select().single());
    const request = toServiceRequest(row);
    setRequests((previous) => [request, ...previous]);
    return request;
  };

  const advanceRequestStatus = async (id: string) => {
    const current = requests.find((request) => request.id === id);
    if (!current) return;
    const result = await supabase.from('service_requests').update({ status: NEXT_STATUS[current.status] }).eq('id', id).select();
    const [row] = rowsOf<ServiceRequestRow>(result);
    if (!row) throw new Error('Only the person who posted this job, or an admin, can change its status.');
    const updated = toServiceRequest(row);
    setRequests((previous) => previous.map((request) => (request.id === id ? updated : request)));
  };

  const removeRequest = async (id: string) => {
    await deleteRow('service_requests', id, 'Only the person who posted this job, or an admin, can remove it.');
    setRequests((previous) => previous.filter((request) => request.id !== id));
  };

  const addWorker = async (input: NewWorker) => {
    const row = rowOf<WorkerRow>(await supabase.from('worker_availability').insert(workerInsert(input)).select().single());
    setWorkers((previous) => [...previous, toWorker(row)]);
  };

  // Job adverts

  const addAdvert = async (input: NewJobAdvert) => {
    const row = rowOf<JobAdvertRow>(await supabase.from('job_adverts').insert(jobAdvertInsert(input)).select().single());
    setAdverts((previous) => [toJobAdvert(row), ...previous]);
  };

  const removeAdvert = async (id: string) => {
    await deleteRow('job_adverts', id, 'Only the person who posted this advert, or an admin, can remove it.');
    setAdverts((previous) => previous.filter((advert) => advert.id !== id));
  };

  const addApplication = async (input: NewJobApplication) => {
    const row = rowOf<JobApplicationRow>(await supabase.from('job_applications').insert(jobApplicationInsert(input)).select().single());
    setApplications((previous) => [...previous, toJobApplication(row)]);
    // The database raises the advert's count itself; mirror it here so the card updates straight away.
    setAdverts((previous) =>
      previous.map((advert) => (advert.id === input.advertId ? { ...advert, applicationCount: advert.applicationCount + 1 } : advert)),
    );
  };

  // Moderation

  const addReport = async (input: NewComplaintReport) => {
    const row = rowOf<ReportRow>(await supabase.from('reports').insert(reportInsert(input)).select().single());
    if (isAdmin) setReports((previous) => [toReport(row), ...previous]);
  };

  const updateReportStatus = async (id: string, status: ReportStatus) => {
    const row = rowOf<ReportRow>(await supabase.from('reports').update({ status }).eq('id', id).select().single());
    const updated = toReport(row);
    setReports((previous) => previous.map((report) => (report.id === id ? updated : report)));
  };

  const setReviewApproved = async (id: string, approved: boolean) => {
    const row = rowOf<SiteReviewRow>(await supabase.from('site_reviews').update({ approved }).eq('id', id).select().single());
    const updated = toSiteReview(row);
    setReviews((previous) => previous.map((review) => (review.id === id ? updated : review)));
  };

  const removeReview = async (id: string) => {
    await deleteRow('site_reviews', id, 'Only admins can remove reviews.');
    setReviews((previous) => previous.filter((review) => review.id !== id));
  };

  return {
    requests,
    workers,
    adverts,
    applications,
    reports,
    reviews,
    loading,
    loadError,
    reload: () => setReloadCount((count) => count + 1),
    addRequest,
    advanceRequestStatus,
    removeRequest,
    addWorker,
    addAdvert,
    removeAdvert,
    addApplication,
    addReport,
    updateReportStatus,
    setReviewApproved,
    removeReview,
  };
}
