/**
 * BeHu plugin API — public declarations (apiVersion 1).
 *
 * Same surface for built-in plugins (src/plugins/<id>/, bundled) and community
 * plugins (<vault>/.behu/plugins/<id>/, loaded at runtime). Everything registered
 * through a PluginContext is disposed automatically when the plugin is disabled.
 * Spec: docs/eklenti-api.md
 */

import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { CompletionSource } from "@codemirror/autocomplete";

// ───────────────────────── basics ─────────────────────────

/** Current plugin API version. Bumped only on breaking changes. */
export declare const API_VERSION: 1;

/** Anything that can be undone. */
export interface Disposable {
  dispose(): void;
}
/** A Disposable or a plain cleanup function. */
export type DisposableLike = Disposable | (() => void);

/** Vault-relative path using "/" separators, never absolute, never containing "..". */
export type VaultPath = string;

/** Key into the plugin's own i18n bundle (lang/<locale>.json) or a literal string. */
export type Text = string | { key: string; args?: Record<string, string | number> };

/** Icon name from the app icon set (lib/icons.ts). */
export type IconName = string;

/** Context key expression, e.g. "editorFocus && fileExt == md". */
export type WhenClause = string;

// ───────────────────────── manifest ─────────────────────────

/** Permissions a community plugin must declare and the user must approve. Built-ins declare them too (documentation + audit). */
export type Permission =
  | "vault:read" //        read files and list folders inside the vault
  | "vault:write" //       create, modify, rename, trash files inside the vault
  | "index:read" //        query the index (links, tags, props, FTS, query DSL)
  | "net" //               HTTP to any host via the kernel (CORS-free)
  | `net:${string}` //     HTTP restricted to one host, e.g. "net:api.example.com"
  | "notify" //            system notifications
  | "shell:open" //        open URLs / reveal files with the OS
  | "clipboard" //         read the clipboard (writing needs no permission)
  | "webview" //           native child webviews (kernel webview service)
  | "system:shortcut" //   global (system-wide) hotkeys
  | "system:tray" //       tray menu items
  | "settings:core"; //    read core settings beyond the public subset

/** Lazy activation triggers. Plugins without any are activated on startup. */
export type ActivationEvent =
  | "onStartup"
  | `onCommand:${string}`
  | `onFileType:${string}` // extension without dot, e.g. "canvas"
  | `onView:${string}` //     view type, side panel or sidebar section id
  | `onFence:${string}` //    markdown fence language, e.g. "query"
  | `onEvent:${string}` //    bus event name, e.g. "vault:opened"
  | `onStage:${string}`; //   a Stage card id is about to be evaluated

export interface PluginManifest {
  /** Reverse-DNS-ish id, lowercase: built-ins "behu.<name>", community "<author>.<name>". Equals the folder name. */
  id: string;
  name: string;
  /** Semver. */
  version: string;
  /** Lowest BeHu app version (semver) the plugin runs on. */
  minAppVersion: string;
  /** Plugin API version the plugin was written against (defaults to 1). */
  apiVersion?: number;
  author: string;
  /** Plain, or per language ({"en":..,"tr":..}) with English as the fallback. */
  description: string | Record<string, string>;
  /** Entry ES module, relative to the plugin folder. Default "main.js". */
  main?: string;
  /** Stylesheet(s), relative to the plugin folder. Injected on activate, removed on deactivate. */
  styles?: string | string[];
  permissions?: Permission[];
  /** Plugin id -> semver range. Must be enabled and activated first. */
  dependencies?: Record<string, string>;
  /** Plugin id -> semver range. Activated first when present and enabled; otherwise ignored. */
  optionalDependencies?: Record<string, string>;
  activationEvents?: ActivationEvent[];
  /** Static declarations, readable before activation. */
  contributes?: StaticContributions;
  /** Optional per-plugin locale list; files live in lang/<locale>.json. */
  locales?: string[];
  /** Built-in only: always on, cannot be disabled (like a core.* id), kept in safe mode and by every preset. */
  required?: boolean;
}

/** Declarations shown in palette, hotkey and settings UIs before the plugin code is loaded. */
export interface StaticContributions {
  commands?: Array<{ id: string; title: Text; icon?: IconName; hotkey?: string | string[]; when?: WhenClause; palette?: boolean }>;
  views?: Array<{ type: string; title: Text; icon?: IconName }>;
  fileTypes?: Array<{ exts: string[]; kind: FileKind; view?: string }>;
  sidePanels?: Array<{ id: string; title: Text; icon: IconName }>;
  sidebar?: Array<{ id: string; title: Text; icon?: IconName; kind: "item" | "section" }>;
  stageCards?: Array<{ id: string; title: Text; icon: IconName }>;
  fences?: string[];
  settings?: SettingsSchema;
  /** Flat legacy key (today's .behu/settings.json) -> namespaced key of this plugin. */
  settingsMigration?: Record<string, string>;
  themeTokens?: Record<string, ThemeTokenValue>;
  events?: string[];
}

// ───────────────────────── plugin module ─────────────────────────

/** Shape of a plugin's main module (default export or named exports). */
export interface PluginModule<E = unknown> {
  /** Called once per enable. The return value becomes the plugin's public exports (see PluginsApi.get). */
  activate(ctx: PluginContext): E | Promise<E>;
  /** Optional; called before auto-disposal of everything registered through ctx. */
  deactivate?(): void | Promise<void>;
}

/** Helper for type inference in plugin code. Identity at runtime. */
export declare function definePlugin<E>(m: PluginModule<E>): PluginModule<E>;

export type PluginState = "disabled" | "installed" | "resolved" | "active" | "failed";

export interface PluginInfo {
  manifest: PluginManifest;
  builtin: boolean;
  state: PluginState;
  error?: string;
}

// ───────────────────────── context ─────────────────────────

export interface PluginContext {
  readonly stage: StageApi;
  readonly id: string;
  readonly manifest: PluginManifest;
  readonly builtin: boolean;
  /** Plugin folder as vault-relative path (community) or "" (built-in). */
  readonly dir: string;
  /** Aborted when the plugin is deactivated; pass to long-running async work. */
  readonly signal: AbortSignal;
  /** Register any extra cleanup; runs on deactivate in reverse order. */
  track<T extends DisposableLike>(d: T): T;
  readonly log: Logger;

  readonly i18n: I18nApi;
  /** Shorthand for i18n.t. */
  t(key: string, args?: Record<string, string | number>): string;

  readonly commands: CommandsApi;
  readonly workspace: WorkspaceApi;
  readonly ui: UiApi;
  readonly menus: MenusApi;
  /** Query sources for Taban and ```query blocks. */
  readonly query: QueryApi;
  /** Tuval (canvas) hooks. */
  readonly canvas: CanvasApi;
  readonly editor: EditorApi;
  readonly slash: SlashApi;
  readonly settings: SettingsApi;
  readonly storage: StorageApi;
  readonly events: EventsApi;
  readonly jobs: JobsApi;
  readonly theme: ThemeApi;
  readonly outlook: OutlookApi;
  readonly plugins: PluginsApi;

  // kernel services (permission-gated)
  readonly vault: VaultApi;
  readonly index: IndexApi;
  /** The decision system ("index:read"): small, explainable, suggest-only decisions (link-worth, inbox routing, duplicates, ...). */
  readonly decide: DecideApi;
  readonly net: NetApi;
  readonly notify: NotifyApi;
  readonly shell: ShellApi;
  readonly webview: WebviewApi;
  readonly system: SystemApi;
  readonly app: AppApi;

  /** Calls into this plugin's own Rust module (built-ins only; throws for community plugins). */
  readonly backend: BackendApi;

  /** Shared library instances (CodeMirror etc.). Community plugins must use these, never bundle their own copies. */
  readonly lib: SharedLibs;
}

export interface Logger {
  debug(...a: unknown[]): void;
  info(...a: unknown[]): void;
  warn(...a: unknown[]): void;
  error(...a: unknown[]): void;
}

// ───────────────────────── commands & hotkeys ─────────────────────────

export interface CommandSpec {
  /** Local id; the global id is "<pluginId>:<id>". */
  id: string;
  title: Text;
  icon?: IconName;
  /** Default hotkey(s), e.g. "Mod+Shift+T". User overrides in .behu/hotkeys.json win. */
  hotkey?: string | string[];
  when?: WhenClause;
  /** Show in the command palette (default true). */
  palette?: boolean;
  /** Extra palette search words (any language; matching is Turkish-aware). */
  keywords?: string[];
  /** Group in the hotkey settings ("app" | "ws" | "editor"); plugins default to "plugin". */
  section?: string;
  /** Reference-only entry in the hotkey list (handled elsewhere, e.g. a CodeMirror keymap); has no `run`. */
  fixed?: boolean;
  /** Return false to let the key event continue to the next handler. */
  /** Palette calls pass `{ source: "palette" }` as first argument; menus pass the target path (string). */
  run?(...args: unknown[]): unknown | false | Promise<unknown>;
}

export interface CommandsApi {
  register(spec: CommandSpec): Disposable;
  /** Execute any command by global id ("behu.export:pdf"). Activates its plugin lazily. */
  execute<R = unknown>(id: string, ...args: unknown[]): Promise<R>;
  /** Set a context key usable in `when` clauses; key is namespaced to the plugin unless it starts with "core.". */
  setContext(key: string, value: unknown): void;
}

// ───────────────────────── views, file types, workspace ─────────────────────────

export type FileKind = "note" | "canvas" | "base" | "image" | "pdf" | "audio" | "video" | "code" | "data" | "other";

/** Framework-agnostic view: mount into `el`, return cleanup. Built-ins may wrap Svelte via `svelteView` from src/kernel/svelte.ts. */
export interface ViewProvider<S = unknown> {
  mount(el: HTMLElement, host: ViewHost<S>): DisposableLike | Promise<DisposableLike>;
}

export interface ViewHost<S = unknown> {
  /** Tab path: a vault file, or a virtual path "<viewType>:<arg>". */
  readonly path: string;
  readonly state: S | undefined;
  /** @internal Svelte context handed to built-in components mounted by `svelteView` (carries the pane handle). */
  readonly context?: Map<unknown, unknown>;
  /** Persist view state into the workspace layout (.behu/workspace.json). */
  setState(s: S): void;
  setTitle(t: string): void;
  /** Fires when the tab becomes visible/hidden. */
  onVisibility(cb: (visible: boolean) => void): Disposable;
}

export interface ViewTypeSpec<S = unknown> extends ViewProvider<S> {
  /** Virtual path prefix, e.g. "tasks" for "tasks:" or "tag" for "tag:<name>". */
  type: string;
  title: Text | ((arg: string) => string);
  icon?: IconName;
  /** Exact tab paths that open this view although they look like files (e.g. "Vortex.md"). */
  aliases?: string[];
}

export interface FileTypeSpec {
  exts: string[];
  kind: FileKind;
  /** Main-body view; omit to only set icon/kind. */
  view?: ViewProvider;
  /** Content for "new file of this type". */
  emptyDoc?: string;
  /** Label for "New …" menus. */
  newLabel?: Text;
}

export interface ActiveFile {
  path: VaultPath;
  ext: string;
}

export interface WorkspaceApi {
  registerView<S>(spec: ViewTypeSpec<S>): Disposable;
  registerFileType(spec: FileTypeSpec): Disposable;
  open(path: string, opts?: { newTab?: boolean; split?: "right" | "down" }): Promise<void>;
  readonly activeFile: ActiveFile | null;
  /** Active CodeMirror view, if a markdown tab is focused. */
  readonly activeEditor: EditorView | null;
  onActiveChange(cb: (f: ActiveFile | null) => void): Disposable;
}

// ───────────────────────── Stage ─────────────────────────

export type VifyKind = "interpret" | "fuse" | "yield" | "vortex";

export interface StageContext {
  note: VaultPath | null;
  block: { line: number; text: string } | null;
  taskUnderCursor: { path: VaultPath; line: number } | null;
  selection: string | null;
  project: VaultPath | null;
  date: string;
  /** Keys per second. */
  typingRate: number;
}

export interface StageFit { score: number; reason: Text; params?: Record<string, unknown> }

export interface StageCardSpec {
  id: string;
  title: Text;
  icon: IconName;
  vify?: VifyKind;
  order?: number;
  maxHeight?: number;
  /** Sync <=5 ms or async <=50 ms; aborted when the context changes. `null` = nothing to say here. */
  when(ctx: StageContext, signal: AbortSignal): StageFit | null | Promise<StageFit | null>;
  render(el: HTMLElement, ctx: StageContext, fit: StageFit): DisposableLike;
  /** Full-height view that covers the Stage ("expand"). */
  expand?(el: HTMLElement, ctx: StageContext): DisposableLike;
}

export type StageMode = "auto" | "pinned" | "manual" | "rail" | "closed";

export interface StageApi {
  registerCard(spec: StageCardSpec): Disposable;
  readonly context: StageContext;
  /** Fires once the context has settled (600 ms). */
  onContext(cb: (ctx: StageContext) => void): Disposable;
  readonly mode: StageMode;
  /** Only valid inside a user gesture; auto-open is the kernel's job. */
  open(): void;
  pin(): void;
  rail(): void;
  close(): void;
}

// ───────────────────────── UI slots ─────────────────────────

export interface SidePanelSpec extends ViewProvider {
  id: string;
  title: Text;
  icon: IconName;
  order?: number;
}

export type SidebarZone = "nav" | "tools" | "section";

export interface SidebarItemSpec {
  id: string;
  /** Where the item sits. Default: kind "item" -> "nav", kind "section" -> "section". */
  zone?: SidebarZone;
  title: Text;
  icon?: IconName;
  order?: number;
  /** "item": a single row/button running a command; "section": a collapsible block with custom content. */
  kind: "item" | "section";
  command?: string;
  view?: ViewProvider;
  badge?(): string | number | null;
}

export type BarSlot = "statusBar" | "tabBar" | "viewHeader" | "ribbon";

export interface BarItemSpec {
  id: string;
  slot: BarSlot;
  icon?: IconName;
  title?: Text;
  command?: string;
  when?: WhenClause;
  order?: number;
  /** Custom rendering instead of an icon button. */
  view?: ViewProvider;
}

/** Global layer above the workspace (e.g. TTS bar, YouTube overlay, quick-add modal). */
export interface OverlaySpec extends ViewProvider {
  id: string;
}

export interface NewTypeSpec {
  id: string;
  title: Text;
  icon: IconName;
  order?: number;
  when?: WhenClause;
  create(opts: { folder?: VaultPath; tab: "current" | "new" }): Promise<VaultPath | void>;
}

export interface UiApi {
  /** @deprecated Becomes a single-card Stage card (expand = provider). Use `stage.registerCard`. */
  registerSidePanel(spec: SidePanelSpec): Disposable;
  /** An entry of the "New" button's type list (long-press / chevron). */
  registerNewType(spec: NewTypeSpec): Disposable;
  registerSidebar(spec: SidebarItemSpec): Disposable;
  registerBarItem(spec: BarItemSpec): Disposable;
  registerOverlay(spec: OverlaySpec): Disposable;
  /** Add an item to the pane header's "⋯" menu. `when` is asked each time the menu opens with the tab path (e.g. `tasks:`), false hides it. */
  registerViewMenuItem(spec: ViewMenuItemSpec): Disposable;
  /** Drag-and-drop target matched by CSS selector inside plugin-owned views. */
  /** Inline `<svg>` markup of an icon from the app icon set ("" when unknown). For plugin-built DOM. */
  icon(name: IconName, size?: number): string;
  registerDropTarget(spec: { selector: string; accept(kind: "file" | "text" | "external", data: unknown): boolean; drop(data: unknown, ev: PointerEvent): void }): Disposable;
  notice(msg: Text, opts?: { timeout?: number; kind?: "info" | "warn" | "error" }): void;
  ask(msg: Text, opts?: { placeholder?: string; value?: string }): Promise<string | null>;
  confirm(msg: Text, opts?: { danger?: boolean }): Promise<boolean>;
  /** Native "save as" dialog: the absolute path the user picked, or null. */
  saveDialog(opts: { defaultPath?: string; filters?: Array<{ name: string; extensions: string[] }> }): Promise<string | null>;
  choose<T>(items: Array<{ label: string; value: T; hint?: string }>, opts?: { placeholder?: string }): Promise<T | null>;
}

// ───────────────────────── context menus ─────────────────────────

export type MenuTarget = "file" | "folder" | "editor" | "tab" | "tag" | "link" | "canvasNode" | "taskItem" | `${string}:${string}`;

export interface MenuItem {
  title: Text;
  icon?: IconName;
  section?: string;
  danger?: boolean;
  /** Omit when the item only opens a `submenu`. */
  run?(): void | Promise<void>;
  submenu?: MenuItem[];
}

export interface MenuContext {
  target: MenuTarget;
  /** Target-specific payload: { path } for file/folder, { view, pos, selection } for editor, { name } for tag … */
  data: Record<string, unknown>;
}

export interface MenusApi {
  /** Provider is asked each time a menu for `target` opens; return items to add. */
  register(target: MenuTarget, provider: (ctx: MenuContext) => MenuItem[] | null): Disposable;
  /** Plugins may define their own targets ("<pluginId>:<name>") and open menus for them. */
  open(target: MenuTarget, data: Record<string, unknown>, at: { x: number; y: number }): void;
}

// ───────────────────────── query sources ─────────────────────────

export interface QuerySourceField {
  key: string;
  title?: Text;
  /** Used for sorting and the cell look. Default "text". */
  type?: "text" | "number" | "date" | "status" | "list";
}
/** One row of a registered source: the values by field key. `path` (a vault path) makes the row open that note on click. */
export type QuerySourceRow = Record<string, unknown> & { path?: VaultPath | null };
export interface QuerySourceSpec {
  /** Global id, used as `source: <id>` in a .base file / `from: <id>` in a ```query block. First come, first served. */
  id: string;
  title: Text;
  icon?: IconName;
  fields: QuerySourceField[];
  rows(params?: { limit?: number }): Promise<QuerySourceRow[]>;
  /** Call `notify` whenever the rows may have changed (the views then ask `rows` again; they are hub surfaces, so bursts collapse into one run). Return the cleanup. */
  watch?(notify: () => void): DisposableLike | void;
}
export interface QueryApi {
  /** Add a source besides the vault notes. It is removed with the plugin: views then show a calm "source is off" state. */
  registerSource(spec: QuerySourceSpec): Disposable;
  /** The rows of your source `id` changed: every open Taban / query card / Tuval card showing it re-runs once (debounced). The same as calling `notify` from `watch`. */
  notify(id: string): void;
}

// ───────────────────────── canvas (Tuval) ─────────────────────────

export type CanvasMenuTarget = "node" | "group" | "edge" | "background" | "selection";
export interface CanvasMenuNode {
  id: string; type: "text" | "file" | "link" | "group";
  x: number; y: number; width: number; height: number;
  text?: string; file?: VaultPath; url?: string; label?: string; color?: string;
}
export interface CanvasMenuContext {
  /** The .canvas file. */
  path: VaultPath;
  target: CanvasMenuTarget;
  /** The node under the pointer (target node / group). */
  node?: CanvasMenuNode;
  edge?: { id: string; fromNode: string; toNode: string; label?: string };
  /** Selected nodes (the node itself when only one). */
  selection: CanvasMenuNode[];
  /** For a group: the nodes lying inside it (not the group itself). */
  members: CanvasMenuNode[];
  /** Pointer position in canvas coordinates. */
  at: { x: number; y: number };
}
export interface ViewMenuItemSpec {
  id?: string;
  title: Text;
  icon?: IconName;
  when?(path: string): boolean;
  run(path: string): void | Promise<void>;
}
export interface CanvasMenuItemSpec {
  /** Optional local id (default: generated). */
  id?: string;
  target: CanvasMenuTarget;
  title: Text;
  icon?: IconName;
  /** Asked each time the menu opens; false hides the item. */
  when?(c: CanvasMenuContext): boolean;
  run(c: CanvasMenuContext): void | Promise<void>;
}
export interface CanvasApi {
  /** Add an item to a Tuval right-click menu. Removed with the plugin. */
  registerMenuItem(spec: CanvasMenuItemSpec): Disposable;
}

// ───────────────────────── editor ─────────────────────────

export interface FenceRenderer {
  /** Render a ```lang block in live preview / reading view. */
  render(source: string, el: HTMLElement, info: { path: VaultPath; lang: string; from: number; to: number }): DisposableLike | void | Promise<DisposableLike | void>;
  /** Keep raw source visible while the cursor is inside the block (default true). */
  revealOnCursor?: boolean;
}

export interface InlineWidgetSpec {
  /** Global regex (with "g") matched on visible lines outside code. */
  match: RegExp;
  toDOM(m: RegExpExecArray, view: EditorView): HTMLElement;
  /** Replace the matched text (true) or decorate beside it (false). Default true. */
  replace?: boolean;
}

export type EditorPanelSlot = "top" | "bottom" | "header";

/** What a selection action sees. `kind`: "outliner" (only list items selected), "longform" (only prose) or "mixed". */
export interface SelectionContext {
  view: EditorView;
  path: VaultPath;
  from: number;
  to: number;
  text: string;
  kind: "outliner" | "longform" | "mixed";
}

/** One entry of the floating selection toolbar (behind its "⋯" button). */
export interface SelectionAction {
  /** Local id; the global id is "<pluginId>:<id>". */
  id: string;
  title: Text;
  icon?: IconName;
  /** "layout" (prose shaping), "convert" (outliner conversions) or "more" (default). */
  group?: "layout" | "convert" | "more";
  /** Hide the action when this returns false (called whenever the toolbar opens). */
  when?(ctx: SelectionContext): boolean;
  run(ctx: SelectionContext): void | Promise<void>;
}

/** A header band above the editor that exists only for some notes (e.g. a project page). */
export interface EditorHeaderSpec {
  /** Local id; the global id is "<pluginId>:<id>". */
  id: string;
  order?: number;
  /** Does this note get the header? `text` is the top of the document (front matter included). Re-checked, debounced, while typing. */
  when(note: { path: VaultPath; text: string }): boolean;
  /** Draw into `el`; the returned cleanup runs when `when` stops holding, the note changes or the plugin is disabled. */
  mount(el: HTMLElement, view: EditorView, path: VaultPath): DisposableLike;
}

export interface EditorApi {
  /** A header band over the editor, present only while `when` holds (typically a front matter test). Disposed with the plugin. */
  registerHeader(spec: EditorHeaderSpec): Disposable;
  /** Add an entry to the selection toolbar's "⋯" menu. Disposed with the plugin. */
  registerSelectionAction(action: SelectionAction): Disposable;
  /** Add a CM6 extension; may be a function re-evaluated on refresh(). Placed in a per-plugin Compartment. */
  registerExtension(ext: Extension | (() => Extension), opts?: { precedence?: "highest" | "high" | "default" | "low" }): Disposable & { refresh(): void };
  registerFence(lang: string, r: FenceRenderer): Disposable;
  registerInlineWidget(spec: InlineWidgetSpec): Disposable;
  registerCompletion(source: CompletionSource): Disposable;
  /** Panels attached to each markdown editor (properties panel, references footer…). */
  registerPanel(slot: EditorPanelSlot, spec: { id: string; order?: number; mount(el: HTMLElement, view: EditorView, path: VaultPath): DisposableLike }): Disposable;
}

// ───────────────────────── slash menu ─────────────────────────

export type SlashGroup = "basic" | "format" | "insert" | "plugins";

/** One entry of the "/" menu. Provide `insert` (text template) or `run` (non-text action). */
export interface SlashItem {
  /** Local id; the global id is "<pluginId>:<id>". */
  id: string;
  title: Text | (() => string);
  /** Short hint shown to the right of the title. */
  hint?: Text | (() => string);
  icon?: IconName;
  /** Default "plugins". */
  group?: SlashGroup;
  /** Extra search words in the user's language / English keywords. Matching is Turkish-aware and diacritic-insensitive. */
  aliases?: string[] | (() => string[]);
  keywords?: string[];
  /** Display-only shortcut, e.g. "Mod+Alt+1". */
  shortcut?: string;
  /** "start": only offered when "/" opens a line (after indent / list marker). Default "any". */
  at?: "start" | "any";
  /** Multi-line block: always starts on its own line; following lines keep the list indent. */
  block?: boolean;
  /** Text that replaces the "/query". "{cursor}" marks the caret (default: end). */
  insert?: string | (() => string);
  /** After inserting, open the editor completion popup (wikilinks, tags). */
  complete?: boolean;
  /** Non-text action. The "/query" is removed first; the editor is passed in. Not used together with `insert`. */
  run?(view: EditorView): void | Promise<void>;
  /** Hide the item while this returns false. */
  when?: () => boolean;
}

/** An item as the menu sees it: texts resolved in the active language and outlook. */
export interface SlashResolved {
  /** Name of the community plugin that added it (built-ins: none). */
  source?: string;
  /** Global id "<pluginId>:<id>". */
  id: string;
  owner: string;
  title: string;
  hint?: string;
  icon?: IconName;
  group: SlashGroup;
  aliases: string[];
  keywords: string[];
  shortcut?: string;
  at: "start" | "any";
  block: boolean;
  /** Resolved template (function form already called). */
  insert?: string;
  complete: boolean;
  run?(view: EditorView): void | Promise<void>;
}

export interface SlashApi {
  /** Contribute an item to the "/" menu. Removed with the plugin. */
  register(item: SlashItem): Disposable;
  /** All visible items right now (`when` applied, texts resolved). Used by the menu plugin. */
  items(): SlashResolved[];
  /** Called when items are added or removed. */
  onChange(cb: () => void): Disposable;
}

// ───────────────────────── settings & storage ─────────────────────────

export type SettingField =
  | { key: string; type: "boolean"; label: Text; desc?: Text; default: boolean }
  | { key: string; type: "number"; label: Text; desc?: Text; default: number; min?: number; max?: number; step?: number }
  | { key: string; type: "string"; label: Text; desc?: Text; default: string; placeholder?: string; multiline?: boolean }
  | { key: string; type: "select"; label: Text; desc?: Text; default: string; options: Array<{ value: string; label: Text }> }
  | { key: string; type: "path"; label: Text; desc?: Text; default: string; folder?: boolean }
  | { key: string; type: "hotkey"; label: Text; desc?: Text; command: string };

export interface SettingsSchema {
  title?: Text;
  icon?: IconName;
  fields: SettingField[];
}

export interface SettingsApi {
  /** Reads "<pluginId>.<key>" from .behu/settings.json (falls back to schema default). */
  get<T = unknown>(key: string): T;
  set(key: string, value: unknown): Promise<void>;
  onChange(key: string | "*", cb: (value: unknown, key: string) => void): Disposable;
  /** Read-only public core settings ("core.language", "core.theme" …). */
  core<T = unknown>(key: string): T;
  /** Settings page section: declarative schema and/or a custom view rendered below it. `id` defaults to "settings"; `order` sorts the nav (default 105, after the plugin manager). */
  registerSection(spec: { id?: string; title?: Text; icon?: IconName; order?: number; schema?: SettingsSchema; view?: ViewProvider; /** Shown while searching settings (default: true when a schema is given). */ searchable?: boolean }): Disposable;
  /** Restore schema defaults for this plugin. */
  reset(): Promise<void>;
}

export interface StorageApi {
  /** <vault>/.behu/plugins/<id>/data.json (community) or <vault>/.behu/data/<id>.json (built-in). */
  load<T = unknown>(): Promise<T | null>;
  save(data: unknown): Promise<void>;
}

// ───────────────────────── i18n ─────────────────────────

export interface I18nApi {
  readonly locale: string;
  /** Look up "<key>" in this plugin's bundle, then the core bundle. */
  t(key: string, args?: Record<string, string | number>): string;
  /** Resolve a Text value. */
  text(t: Text): string;
  onLocaleChange(cb: (locale: string) => void): Disposable;
}

// ───────────────────────── events ─────────────────────────

/** Event map; plugins extend it via declaration merging: `declare module "behu" { interface BehuEvents { "acme.x:done": {...} } }`. */
export interface BehuEvents {
  "vault:opened": { root: string };
  "vault:changed": { paths: VaultPath[] };
  "vault:renamed": { from: VaultPath; to: VaultPath }[];
  "index:done": { files: number };
  "workspace:active": ActiveFile | null;
  "settings:changed": { key: string; value: unknown };
  "plugin:enabled": { id: string };
  "plugin:disabled": { id: string };
  "app:quit": Record<string, never>;
}

export interface EventsApi {
  on<K extends keyof BehuEvents>(name: K, cb: (payload: BehuEvents[K]) => void): Disposable;
  on(name: string, cb: (payload: unknown) => void): Disposable;
  /** Only events in the plugin's own namespace ("<pluginId>:<name>") may be emitted. */
  emit<K extends keyof BehuEvents>(name: K, payload: BehuEvents[K]): void;
  emit(name: string, payload?: unknown): void;
}

// ───────────────────────── jobs ─────────────────────────

export interface JobProgress {
  /** 0..1, or null for indeterminate. */
  report(fraction: number | null, message?: string): void;
}

export interface JobsApi {
  /** Run async work shown in the jobs badge; cancelled via signal on user cancel or plugin disable. */
  run<T>(title: Text, work: (p: JobProgress, signal: AbortSignal) => Promise<T>, opts?: { cancellable?: boolean }): Promise<T>;
  /** Mirror a Rust-side job of this plugin (by job id) in the jobs badge. */
  track(jobId: string, title: Text): Disposable;
}

// ───────────────────────── theme ─────────────────────────

export type ThemeTokenValue = string | { light: string; dark: string };

export interface ThemeApi {
  /** Declare CSS variables "--behu-<pluginShort>-<name>" with defaults; themes may override them. */
  registerTokens(tokens: Record<string, ThemeTokenValue>): Disposable;
  /** Read a resolved token value ("--behu-accent"). */
  token(name: string): string;
  readonly mode: "light" | "dark";
  /** Id of the active BeHu theme ("fener", "kiyi", ...). */
  readonly id: string;
  onModeChange(cb: (mode: "light" | "dark") => void): Disposable;
}

// ───────────────────────── outlook ─────────────────────────

/** Resolved outlook of the vault (docs/tasarim.md §6): preset id + effective settings (user overrides > outlook > core default). */
export interface OutlookInfo {
  id: string;
  settings: Record<string, unknown>;
}
/** Read-only. A plugin can never change the outlook; BeHu suggests plugins, it does not switch them. */
export interface OutlookApi {
  get(): OutlookInfo;
  /** Vocabulary term in the active language and outlook ("capture.name", "tasks.name", "overdue.phrase" ...). */
  term(key: string): string;
  onChange(cb: (o: OutlookInfo) => void): Disposable;
}

// ───────────────────────── inter-plugin ─────────────────────────

export interface PluginsApi {
  /** Exports of another active plugin. Must be listed in (optional)dependencies, else throws. Returns null for an absent optional dep. */
  get<E = unknown>(id: string): E | null;
  isEnabled(id: string): boolean;
  list(): PluginInfo[];
  onChange(cb: (info: PluginInfo) => void): Disposable;
}

// ───────────────────────── kernel services ─────────────────────────

export interface FileStat {
  path: VaultPath;
  isDir: boolean;
  size: number;
  mtime: number;
}

/** Vault-scoped file access. Read needs "vault:read", writes need "vault:write". Paths outside the vault are rejected. */
export interface VaultApi {
  read(path: VaultPath): Promise<string>;
  readBinary(path: VaultPath): Promise<Uint8Array>;
  write(path: VaultPath, data: string | Uint8Array): Promise<void>;
  exists(path: VaultPath): Promise<boolean>;
  stat(path: VaultPath): Promise<FileStat | null>;
  list(dir: VaultPath, opts?: { recursive?: boolean }): Promise<FileStat[]>;
  mkdir(path: VaultPath): Promise<void>;
  /** Rename with link rewriting (core rename service). */
  rename(from: VaultPath, to: VaultPath): Promise<void>;
  /** Moves to trash unless the user chose permanent delete. */
  trash(path: VaultPath): Promise<void>;
  /** Fires with changed paths (debounced). No permission needed. */
  onChange(cb: (paths: VaultPath[]) => void): Disposable;
  onRename(cb: (pairs: Array<{ from: VaultPath; to: VaultPath }>) => void): Disposable;
  /** Contribute warnings shown before a rename ("tag page will break"…). */
  registerRenameWarning(fn: (from: VaultPath, to: VaultPath) => Text | null): Disposable;
  /** Absolute filesystem path, for asset URLs (vault:read). */
  assetUrl(path: VaultPath): string;
}

export interface IndexRow {
  [col: string]: unknown;
}

/** Ghost kinds (docs/akilli-anlam.md, c). The first five work without any model; `complete` needs a generator model. */
export type GhostKind = "link" | "tag" | "date" | "prop" | "list" | "complete";

/** Editor state sent with a ghost request. Every flag defaults to false (the safe side is "no ghost"). */
export interface GhostEditCtx {
  selection?: boolean;
  /** the tab-completion popup is open */
  completionOpen?: boolean;
  /** IME composition in progress */
  composing?: boolean;
  inCode?: boolean;
  inTable?: boolean;
  /** inside the `---` front matter */
  inFrontmatter?: boolean;
  /** cursor on a fresh line right after a paragraph (counts as a sentence end) */
  afterNewline?: boolean;
  /** next line blank or end of document (Kalem fires only here) */
  paraEnd?: boolean;
}

export interface GhostRequest {
  /** Monotonic per window: a request with a higher seq makes every lower one stale. 0 / omitted = "newest". */
  seq?: number;
  path: VaultPath;
  /** 1-based cursor line */
  line: number;
  /** cursor column, char offset in `lineText` (a ghost exists only at line end) */
  col: number;
  lineText: string;
  /** the paragraph up to the cursor, from the editor buffer (unsaved text counts) */
  para: string;
  /** previous sibling list items without markers, oldest first, at most 6 (for `list`) */
  prevItems?: string[];
  /** outlook id; unknown = "denge" */
  outlook?: string;
  trigger?: "pause" | "field" | "idle";
  /** kinds the front end resolved as on (outlook + vault overrides); omitted = the outlook's own list */
  kinds?: GhostKind[];
  /** ms since the last keystroke */
  idleMs: number;
  /** stable id of the paragraph (Liman: one ghost per paragraph) */
  paraId?: string;
  /** `YYYY-MM-DD` of the editor's day; default = local today */
  today?: string;
  ctx?: GhostEditCtx;
}

/** Why a ghost was offered; `code` maps to the i18n key `ghost.reason.<code>` ({pct}, {n}). */
export interface GhostReason {
  code: "similar" | "keywords" | "title" | "alias" | "tag-neighbours" | "tag-usage" | "tag-prefix" | "date-cue" | "prop-usage" | "unit-usage" | "pattern" | "model";
  pct: number | null;
  n: number | null;
}

export interface Ghost {
  kind: GhostKind;
  /** text inserted at the cursor on Tab (a leading space is included when needed) */
  insert: string;
  source: { path: VaultPath; title: string } | null;
  /** 0..1 */
  score: number;
  reason: GhostReason;
  /** char range in `lineText` the ghost is about (a mentioned title, a date cue) */
  anchor: { from: number; to: number } | null;
  /** send back with ghostFeedback */
  key: string;
}

export interface GhostResponse {
  seq: number;
  /** ok | none (nothing good enough / rules do not fire) | blocked (editor state) | off (switched off) | stale (replaced by a newer request) | slow (over budget, dropped) | limit (paragraph already has its ghost) */
  status: "ok" | "none" | "blocked" | "off" | "stale" | "slow" | "limit";
  ghost: Ghost | null;
  ms: number;
  /** the generator could not answer: warming (first use) | no-model | power (battery saving) | failed (`why` = the reason) */
  hint?: { code: "warming" | "no-model" | "power" | "failed"; why: string };
}

/** Query-time index access ("index:read"). Parse-time hooks are Rust-only (built-ins). */
export interface IndexApi {
  search(text: string, opts?: { limit?: number }): Promise<Array<{ path: VaultPath; snippet: string; score: number }>>;
  backlinks(path: VaultPath): Promise<Array<{ path: VaultPath; line: number; context: string }>>;
  links(path: VaultPath): Promise<VaultPath[]>;
  tags(): Promise<Array<{ tag: string; count: number }>>;
  props(path: VaultPath): Promise<Record<string, unknown>>;
  blocks(path: VaultPath): Promise<Array<{ id: string; line: number; text: string; depth: number }>>;
  /** Read-only SQL over public core tables/views (files, blocks, links, tags, props). Prepared, row-limited. */
  sql(query: string, params?: unknown[]): Promise<IndexRow[]>;
  /** Run a query-DSL string (available when behu.query is enabled; otherwise rejects). */
  query(dsl: string): Promise<IndexRow[]>;
  onIndexed(cb: (e: BehuEvents["index:done"]) => void): Disposable;
  /** One ghost suggestion for the editor state (local only; retrieval kinds work without a model). Never rejects for a refusal: see `status`. */
  ghost(req: GhostRequest): Promise<GhostResponse>;
  /** The user's answer to a ghost: rejected ones are not offered again for that note for 7 days; 3 rejects put a kind to sleep for the session. */
  ghostFeedback(path: VaultPath, ghost: Pick<Ghost, "kind" | "key">, accepted: boolean): Promise<void>;
  /** Stop everything in flight (focus left the editor, a key was typed). */
  ghostCancel(): Promise<void>;
}

/** The decision kinds (catalog numbers of docs/karar-sistemi.md): link D1, mention D3, route D4, duplicate D6, bridge D14, task D7, project D8, rest D9, step D13. */
export type DecideKind = "link" | "mention" | "route" | "duplicate" | "bridge" | "task" | "project" | "rest" | "step";
/** `route`: text (+ time, source, line); `link`/`task`: path + paragraph text; `mention`/`duplicate`/`project`/`rest`: path; `step`: project (name) or path (project page). */
export interface DecideInput { path?: VaultPath; text?: string; time?: string; source?: string; line?: number; project?: string; limit?: number }
export interface DecideScope { path?: VaultPath; limit?: number }
/** The "neden?" panel: layer K0 rules, K1 embeddings, K2 reranker, K3 classifier, K4 generator; `rule` is an i18n code (`decide.rule.<rule>`). */
export interface DecideWhy { layer: "K0" | "K1" | "K2" | "K3" | "K4"; rule: string; via: string[]; sources: Array<{ path: VaultPath; snippet: string; score: number }> }
export interface Decision {
  kind: DecideKind; code: string;
  /** link: deger; mention: gercek; route: gorev | not | proje | gunluk; duplicate: ayni | yakin; bridge: kopru; task: gorev; project: proje; rest: dinlenebilir; step: adim */
  label: string;
  /** 0..1, calibrated; always >= the decision's threshold */
  confidence: number;
  /** stable id of the suggestion; pass it to `feedback` */
  key: string;
  layer: string; why: DecideWhy; sources: VaultPath[];
  /** kind-specific: link {target,title,insert}; mention {target,title,matched,insert,from,to,bodyOffset}; route {route,project,page,line}; duplicate {target,mergeInto}; bridge {a,b,titleA,titleB,why}; task {text,date,line}; project {project,page}; rest {path,ageDays}; step {project,text,source} */
  payload: Record<string, any>;
  /** the person opted in to auto-apply AND this decision is D3/D4 with confidence well above its threshold: the UI may apply it (reversibly) */
  auto: boolean; cached: boolean;
}
export interface DecideOutcome {
  /** ok | off (this decision is switched off) | disabled (decisions off) | ai-off (AI master switch) | no-input */
  status: "ok" | "off" | "disabled" | "ai-off" | "no-input";
  kind: DecideKind; decisions: Decision[];
  cost: { k0: number; k1: number; k2: number; k3: number; k4: number };
  ms: number; threshold: number; below: number; cached: boolean;
}
/**
 * Decisions are suggestions: nothing here writes a note. Every call emits the calm `ai-activity` "deciding" pulse from the reranker layer
 * upward, honours the AI master switch and the per-decision switch (Settings > Kararlar), and answers from a cache (keyed by the note's content).
 * A rejected suggestion stays quiet for 90 days; three rejects in a row raise that decision's threshold by 0.05.
 */
export interface DecideApi {
  /** Decide one concrete input (a paragraph, a capture, a note). */
  request(kind: DecideKind, input: DecideInput): Promise<DecideOutcome>;
  /** The best suggestions of a scope: a note (`path`) or the whole vault (no path). */
  candidates(kind: DecideKind, scope?: DecideScope): Promise<DecideOutcome>;
  /** The person's answer to a suggestion (`accepted: false` feeds the reject memory). */
  feedback(kind: DecideKind, key: string, accepted: boolean): Promise<void>;
  /** Fires after feedback or a settings change (re-ask `candidates`). */
  onChange(cb: (kind: DecideKind | null) => void): Disposable;
}

/** CORS-free HTTP through the kernel ("net" or "net:<host>"). */
export interface NetApi {
  fetch(url: string, init?: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array; timeoutMs?: number }): Promise<{ status: number; headers: Record<string, string>; text(): Promise<string>; bytes(): Promise<Uint8Array> }>;
}

export interface NotifyApi {
  /** System notification ("notify"). */
  show(title: string, body?: string): Promise<void>;
}

export interface ShellApi {
  /** Open http(s)/mailto URL in the default app ("shell:open"). */
  openExternal(url: string): Promise<void>;
  /** Reveal a vault file in Finder/Explorer ("shell:open"). */
  reveal(path: VaultPath): Promise<void>;
}

/** Native child webviews owned by the calling plugin ("webview"). */
export interface WebviewApi {
  create(opts: { url: string; rect: DOMRect }): Promise<WebviewHandle>;
}
export interface WebviewHandle extends Disposable {
  navigate(url: string): Promise<void>;
  setRect(rect: DOMRect): void;
  setVisible(v: boolean): void;
  state(): Promise<{ url: string; title: string; loading: boolean }>;
  /** Media control (play/pause/seek) for media pages. */
  media(cmd: "play" | "pause" | { seek: number }): Promise<void>;
}

export interface SystemApi {
  /** System-wide hotkey ("system:shortcut"). */
  registerGlobalShortcut(accel: string, run: () => void): Promise<Disposable>;
  /** Tray menu entry ("system:tray"). */
  registerTrayItem(spec: { id: string; title: Text; run(): void }): Disposable;
  readonly clipboard: { readText(): Promise<string>; writeText(t: string): Promise<void> };
}

export interface AppApi {
  readonly version: string;
  readonly platform: "macos" | "windows" | "linux";
  /** True when started in safe mode (only core + required built-ins active). */
  readonly safeMode: boolean;
  /** Awaited (bounded) before the app quits; use to flush state. */
  onQuit(cb: () => void | Promise<void>): Disposable;
}

/**
 * Bridge to the plugin's own Rust module. Throws NO_BACKEND for plugins without one.
 * 4b: there is no per-plugin Rust registry yet, so `cmd` is the name of the existing Tauri command ("export_markdown"), not "plugin:<short>|<cmd>".
 */
export interface BackendApi {
  invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
  /** Listen to events emitted by the plugin's Rust module ("<pluginId>:<name>"). */
  listen<T = unknown>(event: string, cb: (payload: T) => void): Disposable;
}

/** Shared single instances, so extensions interoperate with the app editor. */
export interface SharedLibs {
  readonly cm: {
    state: typeof import("@codemirror/state");
    view: typeof import("@codemirror/view");
    language: typeof import("@codemirror/language");
    autocomplete: typeof import("@codemirror/autocomplete");
  };
  readonly lezer: { common: typeof import("@lezer/common") };
}
