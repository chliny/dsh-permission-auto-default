/**
 * Switch every genuinely new session to Auto review only while the user chose
 * it as the General settings default.
 *
 * The built-in permission service refuses to persist `auto` as
 * `permission.defaultPreset` (it only resolves `auto` while the Auto review
 * integration is live), so this bundle owns the choice in its own
 * `permission-auto-default` settings namespace. The General settings row
 * contributed by the browser half writes that namespace; this half reads it
 * before each new session and leaves every other session untouched.
 *
 * Only genuinely new sessions switch: `source === 'startup'`, no `isSeeded`
 * fork marker, no `origin: 'subagent'` child. A resumed or forked session keeps
 * whatever the user chose, and a delegated child keeps the `never` approval
 * policy the subagent runtime pins into its session header.
 *
 * @module dsh-permission-auto-default
 */
import z from '@deepseek-ai/schemastery'

/** Auto review's reserved preset key, mirroring `AUTO_PRESET` in dsh-permission-presets. */
const AUTO_PRESET = 'auto'

/** The permission-preset service this row writes through. */
export const inject = ['permissionPresets']

/**
 * Live preference: whether new sessions should start in Auto review. Stored in
 * the profile's user settings document by the General settings row.
 */
export const Config = z.object({
  auto: z.boolean().default(false).volatile(),
})

/**
 * Read the live preference. `schemastery.volatile()` exposes a getter; a plain
 * boolean is accepted so the plugin still works if the field is not wrapped.
 * @param config - the plugin's parsed Config.
 * @returns whether new sessions should start in Auto review.
 */
function autoEnabled(config) {
  const field = config?.auto
  return typeof field?.get === 'function' ? field.get() === true : field === true
}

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
 * Install the settings-gated new-session override.
 * @param ctx - the plugin context.
 * @param config - the plugin's parsed Config.
 */
export function apply(ctx, config) {
  // The browser half owns the General settings row; do not let Settings
  // auto-generate a second page for this namespace.
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })

  ctx.on('agent/created', ({ agent, source }) => {
    if (!autoEnabled(config)) return
    startInAutoReview(ctx, agent, source)
  })
}
