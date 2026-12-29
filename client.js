/**
 * Browser half: replaces the built-in General settings "Default session
 * permission" row with one that also offers the Auto review preset as the
 * new-session default.
 *
 * The built-in Host permission service refuses `auto` as a persisted
 * `permission.defaultPreset`, so choosing Auto here writes this bundle's own
 * `permission-auto-default` settings namespace instead. Every other choice
 * writes the built-in `permission.defaultPreset` and clears the Auto flag, so
 * the plugin is inactive unless Auto is explicitly selected.
 *
 * A same-id registration shadows the shipped row; `priority` orders it before
 * the shipped row (lower wins). DSH 0.3 moved this row to its group-owned
 * `settings.general.group.display.item` slot; the older
 * `settings.general.item` slot stays as a fallback for DSH 0.2.x. The row keeps
 * the shipped row's layout, labels and risk gates, and is written with
 * React.createElement because it ships as a prebuilt browser module with no
 * build step.
 */

window.__ModuleLoader__.load({
  id: 'dsh-permission-auto-default',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    /** Settings namespace owned by this bundle's Host entry. */
    const PLUGIN_NS = 'permission-auto-default'
    /** Built-in permission-preset settings namespace. */
    const PERMISSION_NS = 'permission'
    /** Live Auto review preset key. */
    const AUTO_PRESET = 'auto'
    /** Full access preset key; carries its own risk gate. */
    const FULL_ACCESS_PRESET = 'danger-full-access'
    /** Client locale namespace for this row. */
    const LOCALE_NS = 'permission.auto-default'
    /** Group-owned settings row slot used by DSH 0.3 and newer. */
    const GROUP_ITEM_SLOT = 'settings.general.group.display.item'
    /** Settings row slot used by DSH 0.2.x. */
    const LEGACY_ITEM_SLOT = 'settings.general.item'

    /** Row copy; `zh` is the key-set source of truth and `en` mirrors it. */
    const zh = {
      'title': '会话默认权限',
      'description': '选择新会话的默认权限模式',
      'loading': '加载中',
      'unavailable': '不可用',
      'preset.readOnly': '仅可查看',
      'preset.workspaceWrite': '工作区内修改',
      'preset.fullAccess': '完全权限',
      'confirm.title': '确认启用完全权限？',
      'confirm.description': '启用完全权限后，新会话将减少确认步骤，并且可以直接执行更多操作，包括敏感操作、文件修改或外部命令。仅建议在你信任后续任务时使用。',
      'confirm.acknowledge': '我已了解风险，并愿意继续',
      'confirm.cancel': '取消',
      'confirm.enable': '启用完全权限',
      'auto.label': '自动审查',
      'auto.badge': 'EXP',
      'auto.unavailable': '自动审查插件未启用，新会话将保持原默认权限',
      'auto.confirm.title': '确认启用自动审查（实验）？',
      'auto.confirm.description': '自动审查不使用沙箱。每次原生工具调用和 PTC 内层调用前，都会由与当前 agent 相同的模型进行审查；审查拒绝的调用由你批准或拒绝。此功能仍属实验性，可能误放行或误拒绝，并会消耗额外 token。',
      'auto.confirm.acknowledge': '我已了解这些风险，并愿意继续',
      'auto.confirm.enable': '启用自动审查',
    }

    const en = {
      'title': 'Default session permission',
      'description': 'Choose the default permission mode for new sessions',
      'loading': 'Loading',
      'unavailable': 'Unavailable',
      'preset.readOnly': 'Read Only',
      'preset.workspaceWrite': 'Workspace Write',
      'preset.fullAccess': 'Full access',
      'confirm.title': 'Enable Full access?',
      'confirm.description': 'Full access lets new sessions reduce confirmation steps and perform more actions directly, including sensitive operations, file changes, or external commands. Only use it when you trust subsequent tasks.',
      'confirm.acknowledge': 'I understand the risks and want to continue',
      'confirm.cancel': 'Cancel',
      'confirm.enable': 'Enable Full access',
      'auto.label': 'Auto review',
      'auto.badge': 'EXP',
      'auto.unavailable': 'The Auto review plugin is not enabled, so new sessions keep their default permission',
      'auto.confirm.title': 'Enable Auto review (experimental)?',
      'auto.confirm.description': 'Auto review runs without a sandbox. Before every native tool call and PTC inner call, the same model as the current agent reviews whether to allow it; you approve or reject each call it denies. This feature is experimental, can falsely allow or deny actions, and uses additional tokens.',
      'auto.confirm.acknowledge': 'I understand these risks and want to continue',
      'auto.confirm.enable': 'Enable Auto review',
    }

    const CSS = `
.pad_row { display: flex; align-items: center; gap: 8px; padding: 16px 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
.pad_rowText { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; padding-right: 48px; }
@media (max-width: 767px) { html:not([data-windows-titlebar]):not([data-platform='darwin']) .pad_rowText { padding-right: 16px; } }
.pad_title { font-size: 14px; font-weight: 400; line-height: 22px; color: var(--dsw-alias-label-primary); }
.pad_desc { font-size: 12px; font-weight: 400; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.pad_selector { display: inline-flex; align-items: center; gap: 12px; height: 36px; padding: 0 14px; border: none; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); font: inherit; font-size: 14px; line-height: 22px; color: var(--dsw-alias-label-primary); cursor: pointer; }
@media (hover: hover) { .pad_selector:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }
.pad_selector:disabled { cursor: default; color: var(--dsw-alias-label-dimmed); }
.pad_chevron { flex: none; }
.pad_menu { position: fixed; z-index: 1000; min-width: 200px; max-height: min(50vh, 320px); overflow-y: auto; padding: 4px; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); border: 0.5px solid var(--dsw-alias-border-l2); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16); outline: none; }
.pad_menuItem { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 8px 10px; border: none; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 22px; text-align: left; cursor: pointer; }
.pad_menuItem:hover, .pad_menuItemActive { background: var(--dsw-alias-interactive-bg-hover); }
.pad_menuLabel { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pad_badge { flex: none; font-size: 8px; font-weight: 500; line-height: 10px; letter-spacing: 0.2px; color: var(--dsw-alias-label-tertiary); }
.pad_overlay { position: fixed; inset: 0; z-index: 1001; display: flex; align-items: center; justify-content: center; padding: 24px; background: var(--dsw-alias-bg-mask-1); }
.pad_dialog { width: min(440px, 100%); padding: 20px; border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-1); box-shadow: 0 16px 48px rgba(0, 0, 0, 0.24); outline: none; }
.pad_dialogTitle { margin-bottom: 8px; font-size: 16px; font-weight: 600; line-height: 24px; color: var(--dsw-alias-label-primary); }
.pad_dialogDesc { margin: 0 0 16px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-tertiary); }
.pad_ack { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 16px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.pad_ackInput { margin-top: 2px; }
.pad_dialogActions { display: flex; justify-content: flex-end; gap: 8px; }
.pad_button { height: 32px; padding: 0 14px; border: none; border-radius: var(--dsw-radius-sm); font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; }
.pad_buttonSecondary { background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary); }
.pad_buttonSecondary:hover { background: var(--dsw-alias-interactive-bg-hover); }
.pad_buttonPrimary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
.pad_buttonPrimary:disabled { opacity: 0.5; cursor: default; }
`

    if (typeof document !== 'undefined' && document.querySelector(`style[data-plugin-css="${LOCALE_NS}"]`) === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-permission-auto-default'
      tag.dataset.pluginCss = LOCALE_NS
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    /** Built-in preset display names the shipped row localizes. */
    const DEFAULT_PRESET_NAMES = {
      'read-only': 'Read Only',
      'workspace-write': 'Workspace Write',
      [FULL_ACCESS_PRESET]: 'Full access',
    }

    /** Locale keys for the built-in presets. */
    const PRESET_LABEL_KEYS = {
      'read-only': 'preset.readOnly',
      'workspace-write': 'preset.workspaceWrite',
      [FULL_ACCESS_PRESET]: 'preset.fullAccess',
    }

    /**
     * Render one preset label under the row's own dictionary.
     * @param option - catalog option (id and Host-provided name).
     * @param t - row dictionary lookup.
     * @returns the localized built-in label or the Host's display name.
     */
    function optionLabel(option, t) {
      if (option.id === AUTO_PRESET) return t('auto.label')
      const key = PRESET_LABEL_KEYS[option.id]
      if (key !== undefined && (option.name === undefined || option.name === option.id || option.name === DEFAULT_PRESET_NAMES[option.id])) {
        return t(key)
      }
      const name = option.name ?? option.id
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) return name
      return name.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
    }

    /** Minimal snapshot store consumed through the renderer's hook binding. */
    function createStore(initial) {
      let value = initial
      const listeners = new Set()
      return {
        getSnapshot: () => value,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(next) {
          value = next
          for (const listener of [...listeners]) listener()
        },
      }
    }

    const EMPTY_STATE = {
      status: 'idle',
      error: null,
      writable: false,
      currentValue: '',
      options: [],
      autoEnabled: false,
      autoAvailable: false,
    }

    /** Chevron glyph matching the shipped row's control. */
    function Chevron() {
      return h('svg', {
        className: 'pad_chevron',
        width: 16,
        height: 16,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, h('path', { d: 'M4 6l4 4 4-4' }))
    }

    /**
     * Fixed-position dropdown anchored to the selector.
     * @param props - open state, anchor ref, options, selection and callbacks.
     */
    function Menu({ open, anchorRef, options, selectedId, onSelect, onClose, t }) {
      const menuRef = useRef(null)
      const [position, setPosition] = useState(null)

      useEffect(() => {
        if (!open) {
          setPosition(null)
          return
        }
        const anchor = anchorRef.current
        if (anchor === null) return
        const rect = anchor.getBoundingClientRect()
        const right = Math.max(8, window.innerWidth - rect.right)
        const openUp = window.innerHeight - rect.bottom < 240 && rect.top > 240
        setPosition(openUp
          ? { right, bottom: Math.max(8, window.innerHeight - rect.top + 4) }
          : { right, top: rect.bottom + 4 })
      }, [open, anchorRef])

      useEffect(() => {
        if (!open) return
        const dismiss = () => { onClose() }
        window.addEventListener('resize', dismiss)
        window.addEventListener('scroll', dismiss, true)
        return () => {
          window.removeEventListener('resize', dismiss)
          window.removeEventListener('scroll', dismiss, true)
        }
      }, [open, onClose])

      useEffect(() => {
        if (!open) return
        const onPointer = (event) => {
          const menu = menuRef.current
          const anchor = anchorRef.current
          if (menu !== null && menu.contains(event.target)) return
          if (anchor !== null && anchor.contains(event.target)) return
          onClose()
        }
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          onClose()
        }
        document.addEventListener('mousedown', onPointer, true)
        document.addEventListener('keydown', onKey, true)
        return () => {
          document.removeEventListener('mousedown', onPointer, true)
          document.removeEventListener('keydown', onKey, true)
        }
      }, [open, anchorRef, onClose])

      useEffect(() => {
        if (open && menuRef.current !== null) menuRef.current.focus()
      }, [open])

      if (!open || position === null) return null
      return h('div', {
        ref: menuRef,
        role: 'menu',
        tabIndex: -1,
        className: 'pad_menu',
        style: position,
      }, options.map(option => h('button', {
        key: option.id,
        type: 'button',
        role: 'menuitemradio',
        'aria-checked': option.id === selectedId,
        className: option.id === selectedId ? 'pad_menuItem pad_menuItemActive' : 'pad_menuItem',
        onClick: () => { onSelect(option.id) },
      },
      h('span', { className: 'pad_menuLabel' }, optionLabel(option, t)),
      option.id === AUTO_PRESET ? h('span', { className: 'pad_badge' }, t('auto.badge')) : null)))
    }

    /**
     * Risk acknowledgement dialog for Auto review and Full access.
     * @param props - the pending preset (`null` closes), copy and callbacks.
     */
    function RiskDialog({ kind, onCancel, onConfirm, t }) {
      const [acknowledged, setAcknowledged] = useState(false)
      const dialogRef = useRef(null)
      // The row recreates its callbacks every render; keeping the latest one in a
      // ref lets the open dialog's listeners stay stable, so ticking the
      // acknowledgement box does not reset the dialog.
      const cancelRef = useRef(onCancel)
      cancelRef.current = onCancel

      useEffect(() => {
        setAcknowledged(false)
        if (kind === null) return
        if (dialogRef.current !== null) dialogRef.current.focus()
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          cancelRef.current()
        }
        document.addEventListener('keydown', onKey, true)
        return () => { document.removeEventListener('keydown', onKey, true) }
      }, [kind])

      if (kind === null) return null
      const auto = kind === AUTO_PRESET
      const title = auto ? t('auto.confirm.title') : t('confirm.title')
      const description = auto ? t('auto.confirm.description') : t('confirm.description')
      const acknowledgeLabel = auto ? t('auto.confirm.acknowledge') : t('confirm.acknowledge')
      const enableLabel = auto ? t('auto.confirm.enable') : t('confirm.enable')

      return h('div', {
        className: 'pad_overlay',
        onMouseDown: (event) => { if (event.target === event.currentTarget) onCancel() },
      }, h('div', {
        ref: dialogRef,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title,
        tabIndex: -1,
        className: 'pad_dialog',
      },
      h('div', { className: 'pad_dialogTitle' }, title),
      h('p', { className: 'pad_dialogDesc' }, description),
      h('label', { className: 'pad_ack' },
        h('input', {
          type: 'checkbox',
          className: 'pad_ackInput',
          checked: acknowledged,
          onChange: (event) => { setAcknowledged(event.target.checked) },
        }),
        h('span', null, acknowledgeLabel)),
      h('div', { className: 'pad_dialogActions' },
        h('button', { type: 'button', className: 'pad_button pad_buttonSecondary', onClick: onCancel }, t('confirm.cancel')),
        h('button', {
          type: 'button',
          className: 'pad_button pad_buttonPrimary',
          disabled: !acknowledged,
          onClick: onConfirm,
        }, enableLabel))))
    }

    /**
     * The Permission settings row.
     * @param props - injected data access plus the row locale.
     */
    function PermissionRow({ useAutoDefault, load, select, t }) {
      const state = useAutoDefault(snapshot => snapshot)
      const [open, setOpen] = useState(false)
      const [confirming, setConfirming] = useState(null)
      const triggerRef = useRef(null)

      useEffect(() => { void load() }, [load])

      const closeMenu = useCallback(() => { setOpen(false) }, [])

      useEffect(() => {
        if (state.writable && state.status !== 'unavailable') return
        setOpen(false)
        setConfirming(null)
      }, [state.status, state.writable])

      if (state.status === 'unavailable') return null

      const selected = state.options.find(option => option.id === state.currentValue)
      const busy = state.status === 'idle' || state.status === 'loading'
        || state.status === 'saving' || confirming !== null
      const label = selected !== undefined
        ? optionLabel(selected, t)
        : busy ? t('loading') : t('unavailable')
      const description = state.error ?? (state.autoEnabled && !state.autoAvailable
        ? t('auto.unavailable')
        : t('description'))

      const focusTrigger = () => {
        if (triggerRef.current !== null) triggerRef.current.focus()
      }

      const choose = (id) => {
        setOpen(false)
        if (id === state.currentValue) return
        if (id === AUTO_PRESET || id === FULL_ACCESS_PRESET) {
          setConfirming(id)
          return
        }
        void select(id)
      }

      const cancelConfirmation = () => {
        setConfirming(null)
        focusTrigger()
      }

      const confirmSelection = () => {
        const preset = confirming
        setConfirming(null)
        focusTrigger()
        if (preset !== null) void select(preset)
      }

      return h(React.Fragment, null,
        h('div', { className: 'pad_row' },
          h('div', { className: 'pad_rowText' },
            h('div', { className: 'pad_title' }, t('title')),
            h('div', {
              className: 'pad_desc',
              role: state.error === null ? undefined : 'alert',
            }, description)),
          h('div', { style: { position: 'relative' } },
            h('button', {
              ref: triggerRef,
              type: 'button',
              className: 'pad_selector',
              'aria-haspopup': 'menu',
              'aria-expanded': open,
              disabled: busy || !state.writable || state.options.length === 0,
              onClick: () => { setOpen(value => !value) },
            }, label, h(Chevron)),
            h(Menu, {
              open,
              anchorRef: triggerRef,
              options: state.options,
              selectedId: state.currentValue,
              onSelect: choose,
              onClose: closeMenu,
              t,
            }))),
        h(RiskDialog, {
          kind: confirming,
          onCancel: cancelConfirmation,
          onConfirm: confirmSelection,
          t,
        }))
    }

    return {
      // DSH 0.4 normalizes these associated service keys from `.` to `:` itself,
      // while DSH 0.2/0.3 only provide the dotted names.
      inject: ['slots', 'locale', 'remote', 'remote.settings', 'remote.permissionPresets', 'configForms'],
      apply(ctx) {
        const describeFace = ctx.configForms.describe()
        const store = createStore(EMPTY_STATE)
        let catalog = null
        let loading = null
        let saving = false
        let disposed = false

        const fail = (error) => {
          store.set({
            ...store.getSnapshot(),
            status: 'error',
            error: error instanceof Error ? error.message : String(error),
          })
        }

        const namespaceOf = (ns) => {
          const view = describeFace.getSnapshot().view
          if (view === undefined) return undefined
          return view.namespaces.find(row => row.ns === ns)
        }

        const readCatalog = async () => {
          const result = await ctx.remote.permissionPresets.catalog()
          if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
          catalog = result.value
        }

        const derive = () => {
          if (disposed || saving) return
          const mirrored = describeFace.getSnapshot()
          if (mirrored.view === undefined) {
            if (mirrored.error !== null) fail(mirrored.error)
            return
          }
          const permission = mirrored.view.namespaces.find(row => row.ns === PERMISSION_NS)
          if (permission === undefined) {
            store.set({ ...EMPTY_STATE, status: 'unavailable' })
            return
          }
          if (catalog === null) return
          const plugin = mirrored.view.namespaces.find(row => row.ns === PLUGIN_NS)
          const autoEnabled = plugin !== undefined && plugin.value?.auto === true
          const autoAvailable = catalog.options.some(option => option.value === AUTO_PRESET)
          const currentValue = autoEnabled
            ? AUTO_PRESET
            : (permission.value?.defaultPreset ?? catalog.defaultPreset)
          const options = catalog.defaultOptions.map(option => ({ id: option.value, name: option.name }))
          if (autoAvailable || autoEnabled) options.push({ id: AUTO_PRESET, name: null })
          store.set({
            status: 'ready',
            error: null,
            writable: mirrored.view.writable,
            currentValue,
            options,
            autoEnabled,
            autoAvailable,
          })
        }

        const load = () => {
          if (disposed) return Promise.resolve()
          if (loading !== null) return loading
          store.set({ ...store.getSnapshot(), status: 'loading', error: null })
          loading = Promise.resolve()
            .then(async () => {
              await describeFace.ensure()
              await readCatalog()
              derive()
            })
            .catch((error) => { fail(error) })
            .finally(() => { loading = null })
          return loading
        }

        const refreshCatalog = async () => {
          if (disposed) return
          try {
            await readCatalog()
          } catch (error) {
            fail(error)
            return
          }
          derive()
        }

        const select = async (preset) => {
          if (disposed || saving) return
          const state = store.getSnapshot()
          if (!state.writable) return
          saving = true
          store.set({ ...state, status: 'saving', error: null })
          try {
            if (preset === AUTO_PRESET) {
              const plugin = namespaceOf(PLUGIN_NS)
              if (plugin === undefined) throw new Error('the permission-auto-default settings namespace is unavailable')
              const response = await ctx.remote.settings.mutate(
                PLUGIN_NS,
                [{ op: 'set', path: ['auto'], value: true }],
                plugin.revision,
              )
              if (!response.ok) throw new Error(response.error.message)
              describeFace.acceptView(response.value)
            } else {
              const permission = namespaceOf(PERMISSION_NS)
              if (permission === undefined) throw new Error('the permission settings namespace is unavailable')
              const response = await ctx.remote.settings.mutate(
                PERMISSION_NS,
                [{ op: 'set', path: ['defaultPreset'], value: preset }],
                permission.revision,
              )
              if (!response.ok) throw new Error(response.error.message)
              describeFace.acceptView(response.value)
              const plugin = namespaceOf(PLUGIN_NS)
              if (plugin !== undefined && plugin.value?.auto === true) {
                const cleared = await ctx.remote.settings.mutate(
                  PLUGIN_NS,
                  [{ op: 'set', path: ['auto'], value: false }],
                  plugin.revision,
                )
                if (!cleared.ok) throw new Error(cleared.error.message)
                describeFace.acceptView(cleared.value)
              }
            }
          } catch (error) {
            saving = false
            fail(error)
            return
          }
          saving = false
          derive()
        }

        ctx.effect(() => ctx.locale.register(LOCALE_NS, { zh, en }), 'permission-auto-default: row dictionaries')
        ctx.effect(() => describeFace.subscribe(() => { derive() }), 'permission-auto-default: settings mirror')
        ctx.effect(
          () => ctx.remote.$on('permission-presets/catalog-changed', () => { void refreshCatalog() }),
          'permission-auto-default: catalog invalidation',
        )
        ctx.effect(
          () => ctx.on('connection/reset', () => { void refreshCatalog() }),
          'permission-auto-default: connection reset',
        )
        ctx.effect(() => () => { disposed = true }, 'permission-auto-default: dispose')

        const injected = () => ({
          hooks: { autoDefault: store },
          load,
          select,
        })
        let legacyRegistration = null
        let groupSlotActive = false

        ctx.slots.inject(GROUP_ITEM_SLOT, () => {
          groupSlotActive = true
          if (legacyRegistration !== null) {
            const dispose = legacyRegistration
            legacyRegistration = null
            dispose()
          }
          return ctx.slots.register({
            name: GROUP_ITEM_SLOT,
            id: 'permission',
            order: 0,
            priority: -1,
            locale: LOCALE_NS,
            inject: injected,
          }, PermissionRow)
        })
        ctx.slots.inject(LEGACY_ITEM_SLOT, () => {
          // DSH 0.3 declares this legacy slot too, so register only while the
          // group-owned slot has not appeared; the newer callback removes it.
          if (groupSlotActive) return () => {}
          const dispose = ctx.slots.register({
            name: LEGACY_ITEM_SLOT,
            id: 'permission',
            order: -20,
            priority: -1,
            locale: LOCALE_NS,
            inject: injected,
          }, PermissionRow)
          legacyRegistration = dispose
          return () => {
            if (legacyRegistration === dispose) legacyRegistration = null
            dispose()
          }
        })
      },
    }
  },
})
