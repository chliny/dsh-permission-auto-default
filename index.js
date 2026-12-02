/**
 * Start every genuinely new session in the Auto review permission preset.
 *
 * DSH resolves `permissionPresets.defaultPreset` when an agent is created and
 * writes it through `agent/created`. That listener registers with
 * `prepend: true`, so a plain listener here runs afterwards and can replace the
 * written preset before creation resolves. `AUTO_PRESET` can never be a
 * configured `defaultPreset` (the service throws on that table entry), which is
 * why this has to be an override rather than a settings value.
 *
 * Only genuinely new sessions switch: `source === 'startup'`, no `isSeeded`
 * fork marker, no `origin: 'subagent'` child. A resumed or forked session keeps
 * whatever the user chose, and a delegated child keeps the `never` approval
 * policy the subagent runtime pins into its session header.
 *
 * @module dsh-permission-auto-default
 */

/** Auto review's reserved preset key, mirroring `AUTO_PRESET` in dsh-permission-presets. */
const AUTO_PRESET = 'auto'

/** The permission-preset service this row writes through. */
export const inject = ['permissionPresets']

/**
 * Switch one freshly created session to Auto review.
 * @param ctx - the plugin context carrying the permission-preset service.
 * @param agent - the agent announced by `agent/created`.
 * @param source - why the session lifecycle started.
 */
function startInAutoReview(ctx, agent, source) {
  const { session } = agent
  if (source !== 'startup') return
  if (session.header.isSeeded === true) return
  if (session.header.origin === 'subagent') return

  // `auto` only resolves while the Auto review integration is live; without it,
  // leave the composed default in place instead of failing agent creation.
  if (!ctx.permissionPresets.names.includes(AUTO_PRESET)) {
    ctx.logger.warn('permission-auto-default: the Auto review preset is unavailable; keeping the default preset')
    return
  }
  ctx.permissionPresets.set(session, AUTO_PRESET)
}

/**
 * Install the new-session override.
 * @param ctx - the plugin context.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.on('agent/created', ({ agent, source }) => {
    startInAutoReview(ctx, agent, source)
  }), 'permission-auto-default.agentCreated()')
}
