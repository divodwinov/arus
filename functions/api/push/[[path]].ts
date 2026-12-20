// Pages Function: /api/push/* → the push API (see push/src/api.ts)
import { handle, type Env } from '../../../push/src/api'

export const onRequest = (ctx: { request: Request; env: Env; params: { path?: string[] } }) =>
  handle(ctx.request, ctx.env, '/' + (ctx.params.path ?? []).join('/'))
