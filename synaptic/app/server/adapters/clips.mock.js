// Stands in for the service that reads the creators' clips and says what to make.
// The three kept clips carry public TikTok numbers (11 December 2026). The rest is invented.
import { mock } from './mock.js';

export default function clips() {
  const { film, clips: all, brief } = mock('clips');
  // campaign: { id, brand, countries }
  return { read: async ({ brand }) => ({ film, clips: all, brief: brief[brand] }) };
}
