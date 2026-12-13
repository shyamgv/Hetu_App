import { create } from 'zustand';
import { OnboardingService } from '../services/onboarding.service';
import { SQLiteService } from '../db/sqlite';
import type { PersonalityOut, ProfileOut } from '../types/api.types';

/**
 * True once Hetu has Guna scores for the user: from the quiz, or after one of their
 * conversations has been analysed (when they end it, or 30 minutes after the last message).
 */
export function hasGunaScores(personality: PersonalityOut | null): boolean {
  if (!personality) return false;
  return personality.sattva + personality.rajas + personality.tamas > 0 || !!personality.dominant_guna;
}

let personalityRequest: Promise<void> | null = null;

interface ProfileState {
  profile: ProfileOut | null;
  personality: PersonalityOut | null;
  isLoading: boolean;

  // Actions
  loadProfile: () => Promise<void>;
  loadPersonality: () => Promise<void>;
  setProfile: (p: ProfileOut) => void;
  setPersonality: (p: PersonalityOut) => void;
}

export const useProfileStore = create<ProfileState>((set) => ({
  profile: null,
  personality: null,
  isLoading: false,

  loadProfile: async () => {
    // 1. Read from SQLite immediately for instant offline render
    const cachedProfile = SQLiteService.getProfile();
    if (cachedProfile) {
      set({ profile: cachedProfile, isLoading: false });
    } else {
      set({ isLoading: true });
    }

    // 2. Fetch fresh profile from network if online
    try {
      const profile = await OnboardingService.getProfile();
      SQLiteService.saveProfile(profile);
      set({ profile, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  // A background refresh: leaves isLoading alone, and shares a request already in flight
  loadPersonality: () => {
    personalityRequest ??= OnboardingService.getPersonality()
      .then((personality) => set({ personality }))
      .catch(() => {})
      .finally(() => {
        personalityRequest = null;
      });
    return personalityRequest;
  },

  setProfile: (profile) => {
    SQLiteService.saveProfile(profile);
    set({ profile });
  },
  setPersonality: (personality) => set({ personality }),
}));

