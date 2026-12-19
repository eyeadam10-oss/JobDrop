import { createContext, useContext } from 'react';
import type { MemberProfile } from '@/types';

export interface ProfileLinks {
  /** The profile behind a name, if the visitor can see it. */
  profileOf: (userId: string | null | undefined) => MemberProfile | null;
  /** Opens someone's profile page. */
  open: (userId: string) => void;
}

/** Lets any name on the site open that person's profile, without passing props through every page (App.tsx provides it). */
export const ProfileLinksContext = createContext<ProfileLinks>({ profileOf: () => null, open: () => undefined });

export const useProfileLinks = () => useContext(ProfileLinksContext);
