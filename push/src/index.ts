/** Cron worker: every minute, sends the reminders that are due. */
import { DAY, type Env } from './api'
import { sendPush } from './webpush'

/** Every minute: send what's due. */
async function deliver(env: Env) {
  const now = Date.now()
  const vapid = { privateJwk: JSON.parse(env.VAPID_PRIVATE_JWK) as JsonWebKey, publicKey: env.VAPID_PUBLIC_KEY, subject: env.VAPID_SUBJECT }
  const due = await env.DB.prepare(
    'SELECT jobs.rowid AS rid, jobs.sub, jobs.at, jobs.payload, subs.endpoint, subs.p256dh, subs.auth FROM jobs JOIN subs ON subs.id = jobs.sub WHERE jobs.at <= ?1 ORDER BY jobs.at LIMIT 50',
  )
    .bind(now)
    .all<{ rid: number; sub: string; at: number; payload: string; endpoint: string; p256dh: string; auth: string }>()
  const gone = new Set<string>()
  for (const j of due.results) {
    if (gone.has(j.sub)) continue
    // a reminder more than 2 hours late (worker was down) isn't worth sending
    if (now - j.at <= 2 * 3600_000) {
      try {
        const { status, reason } = await sendPush({ endpoint: j.endpoint, p256dh: j.p256dh, auth: j.auth }, JSON.parse(j.payload), vapid, 6 * 3600)
        await env.DB.prepare('UPDATE subs SET last_sent = ?2, last_status = ?3, last_reason = ?4 WHERE id = ?1').bind(j.sub, now, status, reason).run()
        if (status === 404 || status === 410) gone.add(j.sub)
        else if (status >= 400) console.log('push failed', status, reason)
        // the push service is busy or down: keep the reminder and try again next minute
        if (status === 429 || status >= 500) continue
      } catch (e) {
        console.log('push error', String(e))
        continue
      }
    }
    await env.DB.prepare('DELETE FROM jobs WHERE rowid = ?1').bind(j.rid).run()
  }
  for (const id of gone) {
    await env.DB.batch([env.DB.prepare('DELETE FROM jobs WHERE sub = ?1').bind(id), env.DB.prepare('DELETE FROM subs WHERE id = ?1').bind(id)])
  }
  // forget phones that haven't opened Arus for 60 days
  await env.DB.prepare('DELETE FROM subs WHERE seen < ?1').bind(now - 60 * DAY).run()
}

export default {
  scheduled: (_e: ScheduledController, env: Env, ctx: ExecutionContext) => ctx.waitUntil(deliver(env)),
} satisfies ExportedHandler<Env>
