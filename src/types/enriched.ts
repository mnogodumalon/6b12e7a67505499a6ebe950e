import type { Feedback } from './app';

export type EnrichedFeedback = Feedback & {
  vortragName: string;
};
