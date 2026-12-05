/**
 * Returns a MongoDB filter matching only news articles that are currently public:
 * - Legacy docs without `status`
 * - Docs with `status: 'published'`
 * - Docs with `status: 'scheduled'` whose `scheduledAt` is <= now
 */
export function getPublicNewsFilter(): Record<string, any> {
  return {
    $or: [
      { status: { $exists: false } },
      { status: 'published' },
      { status: 'scheduled', scheduledAt: { $lte: new Date() } },
    ],
  };
}
