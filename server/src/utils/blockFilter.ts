/**
 * Returns SQL fragment for filtering out blocked/muted users' content.
 * The userId param is pushed to the caller's params array.
 *
 * Usage:
 *   if (userId) {
 *     const startIdx = params.length + 1
 *     where += blockMuteFilter(startIdx);
 *     params.push(userId)
 *   }
 */
export function blockMuteFilter(
  startIdx: number,
  authorColumn: string = 'c.author_id'
): string {
  return `AND NOT EXISTS (
  SELECT 1 FROM blocks
  WHERE (blocker_id = $${startIdx} AND blocked_id = ${authorColumn})
     OR (blocker_id = ${authorColumn} AND blocked_id = $${startIdx})
)
AND NOT EXISTS (
  SELECT 1 FROM mutes
  WHERE muter_id = $${startIdx} AND muted_id = ${authorColumn}
)`
}
