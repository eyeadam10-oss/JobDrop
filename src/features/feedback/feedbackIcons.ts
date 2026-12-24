import { Bug, Heart, Lightbulb, MessageSquareText, type LucideIcon } from 'lucide-react';
import type { FeedbackKind } from '@/types';

/** The picture next to each kind of feedback, on the form and in Admin Control. */
export const FEEDBACK_KIND_ICONS: Record<FeedbackKind, LucideIcon> = {
  idea: Lightbulb,
  problem: Bug,
  praise: Heart,
  other: MessageSquareText,
};
