import { DialogueTopic } from '../../types';
import { NORA_INVITATION_TOPICS } from './nora';
import { CLARA_INVITATION_TOPICS } from './clara';
import { ARTHUR_INVITATION_TOPICS } from './arthur';
import { BARNABY_INVITATION_TOPICS } from './barnaby';
import { SORA_INVITATION_TOPICS } from './sora';
import { TOBY_INVITATION_TOPICS } from './toby';

export const INVITATION_TOPICS: readonly DialogueTopic[] = [
  ...NORA_INVITATION_TOPICS,
  ...CLARA_INVITATION_TOPICS,
  ...ARTHUR_INVITATION_TOPICS,
  ...BARNABY_INVITATION_TOPICS,
  ...SORA_INVITATION_TOPICS,
  ...TOBY_INVITATION_TOPICS,
];
