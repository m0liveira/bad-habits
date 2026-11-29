import type { AppState } from './store';

export interface Acknowledgement {
  levelUpsSeen: number;
  finishSeen: boolean;
}

export const noAcknowledgement: Acknowledgement = { levelUpsSeen: 0, finishSeen: false };

export const ackKey = (habitId: string): string => `ack.${habitId}`;

/** What the person has already been shown for this habit (persisted under `ack.<habitId>`). */
export function getAck(s: AppState, habitId: string): Acknowledgement {
  return s.acks[habitId] ?? noAcknowledgement;
}
