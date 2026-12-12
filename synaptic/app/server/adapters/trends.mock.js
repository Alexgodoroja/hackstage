// Stands in for the global trend database.
import { mock } from './mock.js';

export default function trends() {
  const all = mock('trends');
  // ids: only these, also when they are over. Without ids, everything that is current.
  return { list: async ({ ids } = {}) => (ids?.length ? all.filter((t) => ids.includes(t.id)) : all) };
}
