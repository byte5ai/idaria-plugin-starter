/// <reference path="./idaria-plugin-api.d.ts" />
/**
 * Local type stubs for `@idaria/channel-sdk` 0.3.26.
 * Last synced against byte5ai/idaria @ 69d52c2c14e1ac869f7bb2d570f6a4d44e2e2220 (2026-12-07),
 * together with the `@idaria/plugin-api` 1.117.0 stub next to it.
 *
 * Like `@idaria/plugin-api`, this package is provided by the idaria host at
 * runtime and is not on npm. These declarations let a channel compile offline.
 * The live contract lives in the idaria source under
 * `middleware/packages/harness-channel-sdk`.
 *
 * What is mirrored: the channel-authoring surface (`ChannelPlugin`, `CoreApi`,
 * `IncomingTurn`, `ChatAgent` and its stream events, `SemanticAnswer` and the
 * outgoing types, channel routing, conversation stores), copied verbatim from
 * the compiled declarations (`dist/*.d.ts`, doc comments included) of the
 * commit above, plus every type those declarations reference. Types the real
 * package takes from `@idaria/plugin-api` are imported from the plugin-api
 * stub; `CoreApi.registerRoute`/`registerRouter` use the `express` types, so a
 * channel needs `@types/express` as a dev dependency (the example channel has
 * it). Declarations that are referenced but not exported by the real package
 * are declared without `export` (see the `export {}` at the end of the module).
 */
declare module '@idaria/channel-sdk' {
  import type { AgentSpeaker, CaptureDisclosure, CardSupport, CardUpdate, CardUpdateOutcome, ChannelConsentRepairOutcome, ChannelKind, ChannelReadinessReport, Contribution, ConversationMessageKind, ConversationReaction, DataPayload, MessageCardAnswer, MessageTranscriptSegment, PluginContext, PrivacyReceipt, QuestionCard, RecalledContext, SessionCapabilitySnapshot, SessionEventKind, Speaker, SystemNotice, TargetRef } from '@idaria/plugin-api';
  import type { RequestHandler, Router } from 'express';

  export type { CaptureDisclosure } from '@idaria/plugin-api';

  // ──────────────────────────────────────────────────────────────────────
  // agentIdentity.ts
  // ──────────────────────────────────────────────────────────────────────

  /** One input the operator fills in for an agent's bot (a token, an app id). */
  export interface AgentIdentityField {
      /** Key in {@link AgentIdentityProvisionInput.credentials}. `[a-z][a-z0-9_]*`. */
      readonly key: string;
      /** Label per locale; `en` is required, others fall back to it. */
      readonly label: Readonly<Record<string, string>> & {
          readonly en: string;
      };
      /** Short help per locale (where to get the value). Optional. */
      readonly help?: Readonly<Record<string, string>> & {
          readonly en: string;
      };
      /** A secret: never echoed back, rendered as a password input. */
      readonly secret: boolean;
      /** Default true. */
      readonly required?: boolean;
  }

  export interface AgentIdentityProvisionInput {
      /** The agent the bot is for. */
      readonly agentSlug: string;
      /** The agent's display name, for platforms where the bot's name can be set. */
      readonly agentDisplayName: string;
      /** The operator's input, keyed by {@link AgentIdentityField.key}. */
      readonly credentials: Readonly<Record<string, string>>;
  }

  /** Why a bot could not be registered. Returned, never thrown. */
  export type AgentIdentityRefusalCode = 
  /** The platform rejected the credentials (wrong token, revoked app). */
  'invalid_credentials'
  /** A required field is missing or malformed. */
   | 'invalid_input'
  /** The bot is the channel's own default bot. */
   | 'already_in_use'
  /** The platform could not be reached; trying again may work. */
   | 'unreachable';

  /** Who a set of credentials is: the bot's routing key and public name. */
  export interface AgentIdentityDescription {
      /**
       * The bot's routing key, the SAME string the adapter resolves inbound
       * turns on and honours as `asChannelKey`. Lowercase; it must not be a
       * conversation id. Telegram `tg:<botId>`, Discord `discord-app:<appId>`,
       * Slack `slack-bot:<botUserId>`.
       */
      readonly channelKey: string;
      /** The bot's public name on the platform (`@mira_bot`), for display. */
      readonly externalRef?: string;
      /** The name the bot shows in the client, when it differs from the agent's. */
      readonly displayName?: string;
  }

  /** Why credentials were refused. Never contains a credential. */
  export interface AgentIdentityRefusal {
      readonly ok: false;
      readonly code: AgentIdentityRefusalCode;
      /** Operator-readable, no secret in it. */
      readonly message: string;
  }

  export type AgentIdentityIdentifyOutcome = ({
      readonly ok: true;
  } & AgentIdentityDescription) | AgentIdentityRefusal;

  export type AgentIdentityProvisionOutcome = {
      readonly ok: true;
  } | AgentIdentityRefusal;

  /** What the provider can say about a registered bot right now. */
  export interface AgentIdentityStatus {
      /** `running`: the plugin serves the bot. `stopped`: credentials missing or revoked. */
      readonly state: 'running' | 'stopped' | 'unknown';
      /** Operator-readable, no secret in it. */
      readonly detail?: string;
  }

  export interface AgentIdentityProvider {
      /** The channel type this provider serves (`telegram`). Never `teams`. */
      readonly channelType: string;
      /** What the operator enters for one agent's bot. */
      readonly fields: readonly AgentIdentityField[];
      /**
       * Check the credentials with the platform and say which bot they are.
       * MUST have no side effect: nothing is stored, started or renamed. The
       * kernel then refuses the channel's default bot and a bot that belongs to
       * another agent BEFORE anything happens to it, and only otherwise calls
       * {@link provision}.
       */
      identify(input: AgentIdentityProvisionInput): Promise<AgentIdentityIdentifyOutcome>;
      /**
       * Store the credentials in the plugin's vault and start serving the bot
       * `channelKey` (the key {@link identify} returned for the same input).
       * Called only for a bot no agent owns and that is not the default bot.
       */
      provision(input: AgentIdentityProvisionInput, channelKey: string): Promise<AgentIdentityProvisionOutcome>;
      /**
       * Stop serving the bot and forget its credentials. Idempotent; an unknown
       * key is not an error. The kernel deletes its row only after this resolved.
       */
      release(channelKey: string): Promise<void>;
      /** Optional: is the bot served right now (shown on the agent page). */
      status?(channelKey: string): Promise<AgentIdentityStatus>;
      /**
       * Optional: the routing key of the plugin's own default bot (the token in
       * its setup), when it has one. It is the bot every agent without its own
       * bot answers through, and the only unknown bot key the Conductor may route
       * to a binding or a default agent. Read per call.
       */
      defaultChannelKey?(): string | undefined;
      /**
       * Optional: the agent bots (routing keys) that are members of this
       * conversation, as far as the plugin has seen. Used for "who can be heard
       * here" — an agent whose bot is not in the group cannot post into it.
       */
      presentIn?(conversationId: string): Promise<readonly string[]>;
  }

  /**
   * The channel's own default bot, for a channel that registers no
   * {@link AgentIdentityProvider} — Teams, whose agent bots the kernel
   * provisions itself. Same meaning as
   * {@link AgentIdentityProvider.defaultChannelKey}: the bot every agent without
   * its own bot answers through, and the only unknown bot key the Conductor may
   * route to a binding or a default agent. Read per call; undefined when the
   * plugin serves no default bot.
   */
  export interface DefaultChannelKeyProvider {
      /** The channel type this provider serves (`teams`). */
      readonly channelType: string;
      /** The default bot's routing key (Teams `28:<appId>`). */
      defaultChannelKey(): string | undefined;
  }

  // ──────────────────────────────────────────────────────────────────────
  // aiDisclosure.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * AI-Act Art. 50 — the channel-agnostic carrier for the AI disclosure in the
   * outgoing contract. Issue #643 (epic #642).
   *
   * The disclosure is HARNESS-owned, computed OUTSIDE the LLM's output stream: a
   * model can ignore a system-prompt instruction and the persona config overrides
   * it anyway (epic #642), so the marking lives here, behind the model, in the
   * outgoing contract. Two carriers, deliberately:
   *
   *   - the structured {@link AiDisclosure} → `SemanticAnswer.aiDisclosure`, for
   *     channels with a rich UI (badge, footer);
   *   - the same line folded into `SemanticAnswer.text` — the ONE field every
   *     connector MUST render (outgoing.ts) — so the marking reaches the wire-only
   *     channels (Teams, Telegram, Slack, Discord, WhatsApp) that have no
   *     provenance slot. Direct precedent: `withMcpInputPrompt` folds a card into
   *     `text` for the same "honest degradation" reason (toSemanticAnswer.ts).
   *
   * This module ships the reusable primitives — the shipping-default policy, the
   * DE/EN text composer, the first-turn-per-scope fold decision and the
   * apply step. Per-turn resolution (which channel, which locale, operator setup
   * fields) is wired in the orchestrator in #644; the machine-readable envelope
   * marker for the API/MCP paths is the separate #647 (provenance.ts).
   */

  /**
   * Disclosure verbosity. `'off'` is reachable ONLY through explicit operator
   * configuration — never the shipping default, and not settable from within a
   * turn (a turn does not construct an operator-sourced policy; only the
   * operator's instance config does). See {@link applyAiDisclosure}, which
   * refuses an `'off'` that is not operator-sourced.
   */
  export type AiDisclosureLevel = 'standard' | 'concise' | 'off';

  /**
   * The structured disclosure carried on `SemanticAnswer.aiDisclosure`. Built by
   * the harness, never by the model. Present on every turn the disclosure is
   * active (even when the line is NOT folded into `text`: a field that appears
   * only when folded cannot tell a client the state is still active). Absent only when an
   * operator turned it `'off'`.
   */
  export interface AiDisclosure {
      /** The composed, ready-to-render disclosure line (the same text folded into
       *  `SemanticAnswer.text`). Plain text — no markup a screen reader would trip on. */
      readonly text: string;
      /** The active level. `'off'` never appears here — an off policy produces no
       *  {@link AiDisclosure} at all. */
      readonly level: Exclude<AiDisclosureLevel, 'off'>;
      /** The locale the line was composed in, normalized to `'de'` / `'en'`. Lets a
       *  rich-UI channel label or localize its own chrome around the line. */
      readonly locale: string;
      /** Where the effective level came from: the shipping default, or the
       *  operator's instance config. Makes a deviation from the delivered state
       *  visible instead of silent (epic #642). */
      readonly source: 'default' | 'operator';
      /**
       * #644 — verbatim operator-authored addendum, folded into `text` on its own
       * paragraph AFTER the marking line (never before, never in its place). Rides
       * the structured carrier so every path that forwards this disclosure —
       * including the ctx-less `toSemanticAnswer(result)` the proactive routine
       * runner calls — appends it too. Follows the `RoutineStaticMarkdownSection`
       * contract: renderer-verbatim, no LLM or data involvement. Absent when the
       * operator set none. It can only ADD to the marking, never replace it: an
       * `'off'` disclosure produces no {@link AiDisclosure} at all, so there is no
       * carrier for a note to ride (AC5).
       */
      readonly operatorNote?: string;
      /**
       * #2087 — the operator's frequency setting this answer was decided under.
       * Absent on a disclosure that was resolved before the answer was decided.
       */
      readonly frequency?: AiDisclosureFrequency;
      /** #2087 — pause (minutes) the `per_conversation` frequency was configured with. */
      readonly pauseMinutes?: number;
      /**
       * #2087 — which VISIBLE markers are due on this answer. Channels render
       * their own chip / native label only when `chip` is true; the text line is
       * already folded into `text` when `textLine` is true. The structured field
       * itself stays on every answer regardless.
       */
      readonly markers?: DisclosureMarkers;
  }

  /**
   * The operator-resolvable policy for one channel. The shipping default is
   * {@link DEFAULT_AI_DISCLOSURE_POLICY}; an operator overrides `level`, `locale`
   * and, by doing so, flips `source` to `'operator'`. Per-channel resolution
   * (operator config → a policy per channel) and the setup fields that feed it
   * land with the orchestrator in #644; this module carries the shape and the
   * shipping default only.
   */
  export interface AiDisclosurePolicy {
      readonly level: AiDisclosureLevel;
      readonly source: 'default' | 'operator';
      /** Operator locale override; absent → the per-turn / channel locale, then `'de'`. */
      readonly locale?: string;
      /** #2087 — how often the visible markers appear; absent → `channel_default`. */
      readonly frequency?: AiDisclosureFrequency;
      /** #2087 — pause (minutes) after which `per_conversation` shows the marker again. */
      readonly pauseMinutes?: number;
  }

  /**
   * Records which conversation scopes have already been shown the folded
   * disclosure, so it is folded into `text` only on the FIRST turn of a scope
   * (the structured field still rides every turn). Deliberately tiny — the kernel
   * wires a concrete instance in #644.
   *
   * Fail-safe is the CALLER's contract, not the store's: {@link applyAiDisclosure}
   * folds whenever the store is absent, the scope is unknown, or `hasSeen` throws.
   * A missing disclosure is a compliance gap; a repeated one is only noise —
   * so on any doubt we repeat.
   */
  export interface DisclosureSeenStore {
      /** True when this scope has already had the disclosure folded into `text`. */
      hasSeen(scope: string): boolean;
      /** Mark this scope as having had the disclosure folded in. */
      markSeen(scope: string): void;
  }

  /** Inputs to {@link applyAiDisclosure}. All optional — the zero-config call
   *  resolves the shipping default and folds it (AC1). */
  export interface ApplyAiDisclosureContext {
      /** Resolved operator policy for this channel; absent → the shipping default. */
      readonly policy?: AiDisclosurePolicy;
      /** A disclosure the orchestrator already resolved this turn (#644). When
       *  present it is used verbatim and `policy` is not consulted — the single
       *  derivation, reused (cf. deriveAgentsConsulted). */
      readonly disclosure?: AiDisclosure;
      /** Per-turn locale; absent → the policy locale, then `'de'`. */
      readonly locale?: string;
      /** Conversation scope for the first-turn fold decision. */
      readonly scope?: string;
      /** Seen-store backing the first-turn fold decision. */
      readonly seen?: DisclosureSeenStore;
      /** Assistant display name to weave into the line. */
      readonly assistantName?: string;
      /** #2087 — frequency override; absent → the policy's, then `channel_default`. */
      readonly frequency?: AiDisclosureFrequency;
      /** #2087 — the speaking agent, for `per_conversation`. */
      readonly agentId?: string;
      /** #2087 — pause for `per_conversation`; absent → the policy's, then 60. */
      readonly pauseMinutes?: number;
      /** #2087 — backing store for `per_conversation`. */
      readonly markerStore?: DisclosureMarkerStore;
      /**
       * #2087 — the conversation key `per_conversation` remembers its last speaker
       * under. It must NOT contain the speaking agent: "again when another agent
       * speaks" compares with the previous speaker, so every agent of the
       * conversation has to read and write the same entry. Absent → `scope`.
       */
      readonly markerScope?: string;
      /** #2087 — clock, epoch ms. Tests inject it. */
      readonly now?: number;
      /**
       * #644 — verbatim operator-authored addendum appended after the marking line
       * when the line is folded. Ignored when a pre-resolved {@link disclosure} is
       * supplied (that carrier already fixes its own note). Blank / whitespace-only
       * is treated as absent.
       */
      readonly operatorNote?: string;
  }

  // ──────────────────────────────────────────────────────────────────────
  // channelIdentityLinks.ts
  // ──────────────────────────────────────────────────────────────────────

  /** An account an operator may link a channel account to (picker row). */
  export interface LinkableAccount {
      /**
       * What `offerLink` takes: an account's `users.id`, or — ADR-0300 — a
       * directory person as `directory:<id>` (a colleague of the Entra tenant
       * without a web login). Pass it through unchanged.
       */
      readonly userId: string;
      readonly displayName: string;
      readonly email: string;
      /** ADR-0300 — `person` for a directory person; absent or `account` for an account. */
      readonly kind?: 'account' | 'person';
  }

  /** The account a channel account is linked to. */
  export interface ChannelAccountLink {
      readonly channelType: string;
      readonly channelUserId: string;
      /** `users.id` of the linked account, or `directory:<id>` for a directory person (ADR-0300). */
      readonly userId: string;
      /** The account's display name (from `users`), for texts like "connected as". */
      readonly displayName: string;
      /** ISO time the link was made. */
      readonly linkedAt?: string;
  }

  /** Why the kernel refused a link request. */
  export type ChannelIdentityLinkRefusal = 
  /** No valid operator session in the cookie header. */
  'no_session'
  /** The account does not exist or is not active. */
   | 'unknown_user'
  /** The plugin does not serve this channel type, or it cannot be linked. */
   | 'unsupported_channel'
  /** The offer is unknown, used, or expired. */
   | 'unknown_offer'
  /** `unlink` of a channel account that has no link. */
   | 'not_linked'
  /** The kernel cannot link right now (no knowledge graph, store failure). */
   | 'unavailable';

  export type ChannelIdentityLinkOutcome<T> = ({
      readonly ok: true;
  } & T) | {
      readonly ok: false;
      readonly reason: ChannelIdentityLinkRefusal;
  };

  export interface LinkOffer {
      /** Opaque, single-use. Carry it (or a token mapping to it) in the deep link. */
      readonly offerId: string;
      readonly account: {
          readonly userId: string;
          readonly displayName: string;
      };
      /** ISO expiry; an offer lives at most {@link MAX_LINK_OFFER_TTL_MS}. */
      readonly expiresAt: string;
  }

  /**
   * `CoreApi.channelIdentityLinks` — present on kernels that ship ADR-0225.
   * Bound to the calling plugin: a `channelType` it does not serve is refused
   * (`unsupported_channel`).
   */
  export interface ChannelIdentityLinks {
      /** Active accounts for the operator's picker; `null` without a valid operator session. */
      listLinkableAccounts(cookieHeader: string | undefined): Promise<readonly LinkableAccount[] | null>;
      /**
       * The operator offers to link a channel account of `channelType` to
       * `userId`. Nothing is linked yet: the person proves control of the channel
       * account by redeeming the offer.
       */
      offerLink(cookieHeader: string | undefined, request: {
          readonly channelType: string;
          readonly userId: string;
          readonly ttlMs?: number;
      }): Promise<ChannelIdentityLinkOutcome<LinkOffer>>;
      /**
       * Redeem an offer for the channel user the platform attested. Links the
       * channel identity to the offered account (replacing an earlier link) and
       * records the offering operator as the actor. Single-use.
       */
      redeemLink(request: {
          readonly channelType: string;
          readonly channelUserId: string;
          readonly offerId: string;
          readonly displayName?: string;
      }): Promise<ChannelIdentityLinkOutcome<{
          readonly link: ChannelAccountLink;
      }>>;
      /** The link of a channel account, or `null` when it has none. */
      linkOf(request: {
          readonly channelType: string;
          readonly channelUserId: string;
      }): Promise<ChannelAccountLink | null>;
      /** The operator removes a link; the channel account gets its own identity again. */
      unlink(cookieHeader: string | undefined, request: {
          readonly channelType: string;
          readonly channelUserId: string;
      }): Promise<ChannelIdentityLinkOutcome<Record<never, never>>>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // channelKeyDirectory.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Channel-key directory contract — opt-in by each channel-kind plugin.
   *
   * The operator dashboard's `/operator/channels` page needs to know which
   * `(channel_type, channel_key)` pairs actually exist on the platform so it
   * can present them as pickable entries instead of asking the operator to
   * memorise cryptic strings ("28:bot-app-id:guid" for Teams,
   * "@bot_username" for Telegram, …).
   *
   * Each channel-kind plugin owns this knowledge: it knows its own bot
   * registration, its installed-app conversation references, its
   * Telegram-bot-token-derived username, etc. A plugin contributes a
   * `ChannelKeyDirectory` during activate(); the kernel's
   * `ChannelDirectoryRegistry` aggregates them and exposes the union to the
   * operator-channels REST surface.
   *
   * **No platform-level discovery via Graph / external APIs.** Discovery
   * lives inside the plugin that owns the channel — that keeps generic
   * platform code free of channel-specific permissions, and avoids the
   * "M365-only" cliff that would block Telegram / Slack / Email
   * integrations from ever using the same UX. A Teams plugin MAY use
   * Graph internally for label enrichment; that is its choice, not the
   * platform's.
   */
  /** One concrete (channel_type, channel_key) entry the plugin recognises. */
  export interface ChannelKeyEntry {
      /** The opaque key stored in `channel_bindings.channel_key`. Stable across
       *  registrations. Format is channel-specific:
       *   - Teams: `28:<bot-app-id>:<service-url-token>` or the conversation id
       *   - Telegram: `@bot_username` or the numeric chat id
       *   - Email: the bot-inbox address
       *
       *  The platform never parses this — it is treated as an opaque routing
       *  selector. The plugin that produced it is the only thing that knows
       *  how to dispatch on it. */
      readonly key: string;
      /** Operator-facing label for the picker. Should be self-describing
       *  enough that two adjacent rows are distinguishable without consulting
       *  the key (e.g. "idaria Production Bot · Marketing team" rather than
       *  bare "Production Bot"). */
      readonly label: string;
      /** Free-form context shown beside the label — environment, tenant
       *  hint, conversation name. Optional. */
      readonly hint?: string;
      /** Display names of the conversation's members, resolved by the plugin
       *  (e.g. via Graph for Teams). Capped by the plugin (recommended: 8) —
       *  `memberCount` carries the uncapped total. These are data, not UI
       *  copy: the dashboard composes the visible sentence from its own
       *  message catalog. Optional — omitted when the plugin cannot resolve
       *  members (missing permissions, non-conversation entries). */
      readonly members?: readonly string[];
      /** Total number of members in the conversation, including those not
       *  listed in `members` because of the cap. Optional. */
      readonly memberCount?: number;
  }

  export interface ChannelKeyDirectory {
      /** The channel-type string used in `channel_bindings.channel_type`. The
       *  plugin owns the canonical spelling — the platform never derives it
       *  from the plugin id. */
      readonly channelType: string;
      /** Display name of the contributing plugin, for the dashboard's
       *  per-row "via @idaria/channel-teams" hint. */
      readonly originPluginId: string;
      /** Returns the keys this plugin can route. Called once per
       *  `/operator/channels` page load — keep it synchronous-fast (read
       *  from in-memory state set at activate()), or memoise inside the
       *  plugin if a remote call is needed.
       *
       *  Errors are caught + logged by the registry; an offline plugin
       *  degrades to "no keys" without breaking the page. */
      listKeys(): Promise<readonly ChannelKeyEntry[]>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // channelRouting.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Per-binding channel routing seam (US7).
   *
   * The platform's multi-orchestrator registry builds one *scoped* orchestrator
   * per Agent — each carrying only the domain tools its enabled plugins grant.
   * Inbound channel turns must reach the Agent the operator *bound* to their
   * `(channel_type, channel_key)`, not the shared, fully-tooled `chatAgent`
   * singleton. The orchestrator plugin publishes a {@link ChannelBindingResolver}
   * under {@link CHANNEL_RESOLVER_SERVICE} that does exactly that lookup.
   *
   * A channel adapter that holds a *single* agent across many conversations
   * (Teams, Telegram) must therefore resolve the agent **per turn** — keyed by
   * the conversation's `(channelType, channelKey)` — rather than caching
   * `getChatAgent(ctx)` once at activate(). {@link resolveChatAgentForChannel}
   * is the blessed way to do that: it consults the resolver and degrades to the
   * shared singleton when no binding (and no platform fallback Agent) matches, so
   * deployments without the multi-orchestrator registry behave exactly as before.
   */
  /**
   * Service-registry key under which the orchestrator plugin publishes its
   * channel resolver. Stable contract — channels resolve it by this name.
   */
  export const CHANNEL_RESOLVER_SERVICE = "channelResolver";

  /**
   * #2055 — `bound`: the turn belongs to this agent. `reject`: no agent answers;
   * {@link ChannelResolveResult.notice} says why, in a `system` notice the
   * sender should get. There is no fallback agent (spec 2042 INV-7).
   */
  export type ChannelResolveDecision = 'bound' | 'reject';

  /** #2055 — who sent the turn and what they addressed, as far as the channel knows. */
  export interface ChannelRouteContext {
      /**
       * The sender as a principal: `turnPrincipal(userRef, origin.principal)` /
       * `channelUserPrincipal(userRef)` from this SDK — the one form for every
       * channel. Without it only agents available to everyone answer, and
       * `/agent` cannot store a selection.
       */
      readonly principal?: string;
      /** An agent slug the sender addressed explicitly. */
      readonly explicitSlug?: string;
      /** Locale for the notice text (`de`, `en`). */
      readonly locale?: string;
      /**
       * ADR-0386 — the conversation the turn happens in. State it when
       * `channelKey` is an agent's own bot: the kernel then knows the room, and a
       * team member that came along with its lead can be addressed there by
       * people who may use the lead.
       */
      readonly conversationId?: string;
      /**
       * ADR-0386 — the room when it is wider than the conversation: the same
       * value the channel states as `scopeId` on its membership events (Teams:
       * the group id of the team). The channel says what its room is.
       */
      readonly scopeId?: string;
  }

  /** What {@link ChannelBindingResolver.resolve} returns for a lookup. */
  export interface ChannelResolveResult {
      readonly decision: ChannelResolveDecision;
      /**
       * The {@link ChatAgent} to hand the turn's text to — ALWAYS present when
       * the platform has a registry, on `reject` too. It handles `/agent <name>`,
       * `/agent` and `/agents` itself (the management layer stores the selection
       * and answers as `system`); on `bound` every other message reaches the
       * agent, on `reject` it is answered with {@link notice} from `system`. A
       * channel just passes the text through.
       */
      readonly chatAgent?: ChatAgent;
      /**
       * `true` iff the key IS the agent's provisioned identity — the bot that
       * was registered to BE this agent — rather than a binding an operator (or
       * the auto-bind sweep) chose for it.
       *
       * Only matters for an adapter that probes MORE THAN ONE key per turn.
       * Teams has two: the conversation the message arrived in, and the bot's own
       * `28:<appId>`. Several provisioned bots can share one group chat, so a hit
       * on the conversation identifies the chat, never the bot — prefer an
       * exclusive hit over any other, no matter which key you probed first.
       *
       * Optional and additive. Older platforms never set it and adapters that
       * ignore it behave exactly as they did before.
       */
      readonly exclusive?: boolean;
      /**
       * #2055 — with `reject`: the `system` notice for the sender (the agent is
       * disabled, deleted or not available to them, or nothing addressed an
       * agent). Post it with speaker `system`, never as an agent's answer.
       */
      readonly notice?: SystemNotice;
      /**
       * #2045 — with `bound`: the agent that will answer, known before the answer
       * (name, avatar), so a channel can show it or acknowledge long work in the
       * agent's own name.
       */
      readonly speaker?: AgentSpeaker;
      /**
       * #2055 — why this agent (or this refusal) was chosen: `identity` (the key
       * IS the agent's own bot), `explicit` (addressed by slug or id),
       * `selection` (the sender's `/agent` choice), `binding` (an operator bound
       * the key) or `default` (the default-agent table). An adapter that probes
       * more than one key per turn prefers a decided match (`identity`,
       * `explicit`, `selection`, `binding`) over `default`, which every key
       * answers alike. Absent on older platforms.
       */
      readonly match?: 'identity' | 'explicit' | 'selection' | 'binding' | 'default';
  }

  /**
   * Structural view of the orchestrator's `ChannelResolver` — the only surface a
   * channel plugin consumes. Kept structural so the SDK does not take a build
   * dependency on `@idaria/orchestrator`.
   */
  export interface ChannelBindingResolver {
      resolve(channelType: string, channelKey: string, context?: ChannelRouteContext): ChannelResolveResult;
      /**
       * #2045 / #2059 — explicit addressing by agent id (a canvas, a UI with an
       * agent picker): that agent, checked like any routing target (enabled,
       * not deleted, available to the sender in this channel), or `reject` with
       * the notice naming it. Never another agent.
       */
      resolveAgent?(agentId: string, target: {
          readonly channelType: string;
          readonly channelKey: string;
      }, context?: ChannelRouteContext): ChannelResolveResult;
  }

  /**
   * Resolve the {@link ChatAgent} bound to a given `(channelType, channelKey)`
   * via the platform {@link CHANNEL_RESOLVER_SERVICE}, falling back to the shared
   * singleton agent ({@link getChatAgent}) only when the resolver service is not
   * published (no multi-orchestrator registry — e.g. a Postgres-less minimal
   * deployment, where the singleton IS the deployment's orchestrator).
   *
   * byte5ai/idaria#1598 — a resolver REJECT (no binding and no platform
   * fallback Agent, or a provisioned bot whose Agent is not servable) returns
   * `undefined`: the turn is refused, never answered by an orchestrator nobody
   * bound to this key.
   *
   * Call this **per turn**. A channel adapter that caches the result at
   * activate() defeats per-binding routing and hot config reloads — the whole
   * point of the seam.
   *
   * Returns `undefined` when the resolver rejects, or when no singleton is
   * available (orchestrator plugin inactive); callers SHOULD surface a clear
   * "no orchestrator for this conversation" message rather than silently
   * dropping the turn.
   *
   * @example
   * // Teams: channelType is constant for the plugin; channelKey is the
   * // conversation id the operator binds in the dashboard.
   * const agent = resolveChatAgentForChannel(ctx, 'teams', conversationId);
   * if (!agent) throw new Error('orchestrator unavailable');
   * const answer = await agent.chat({ userMessage, sessionScope, userId });
   */
  export function resolveChatAgentForChannel(ctx: PluginContext, channelType: string, channelKey: string, context?: ChannelRouteContext): ChatAgent | undefined;

  // ──────────────────────────────────────────────────────────────────────
  // chatAgent.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * The closed answer-size scale. Mirrors `ANSWER_VERBOSITY_LEVELS` in the
   * orchestrator package (which depends on this one, so the list lives here by
   * value and there by name); the orchestrator parses, never trusts, the wire.
   */
  export const ANSWER_VERBOSITY_LEVELS: readonly ["tldr", "brief", "standard", "detailed", "max"];

  export type AnswerVerbosityLevel = (typeof ANSWER_VERBOSITY_LEVELS)[number];

  /** The level a turn was answered under, and where it came from. */
  export interface AnswerVerbosityInfo {
      readonly effective: AnswerVerbosityLevel;
      readonly source: 'turn' | 'configured';
  }

  /**
   * Orchestrator surface contract — the duck-typed interface every chat-handling
   * implementation satisfies (the concrete `Orchestrator` class plus any
   * wrappers like the answer-verifier's `VerifierService`). Channel adapters
   * (Teams, Telegram, the HTTP dev route) hold a `ChatAgent` and never depend
   * on the concrete class — that lets the kernel swap in wrappers without
   * touching the connector code.
   *
   * `chat()` returns the channel-agnostic `SemanticAnswer` — connector plugins
   * translate it to their native wire format (Adaptive Card / MarkdownV2 +
   * inline keyboards / …). `chatStream()` stays internal-observability-shaped
   * so dev UIs and the verifier wrapper can render a live trace.
   *
   * Lifted from `middleware/src/services/orchestrator.ts` in S+10-2 so the
   * orchestrator-plugin (S+10-3/4) and channel-plugins-final (S+11) can
   * consume it without depending on the kernel-internal class.
   */
  /**
   * Channel-side hooks the route wires up so it can render a live "what is the
   * agent doing right now" indicator. All callbacks are optional and
   * fire-and-forget — the orchestrator never throws if a hook errors.
   *
   * Structurally compatible with the orchestrator-internal `AskObserver` so
   * the orchestrator's wider observer type assigns into this without copying
   * fields.
   */
  export interface ChatStreamObserver {
      onIteration?(ev: {
          iteration: number;
      }): void;
      onIterationPhase?(ev: {
          iteration: number;
          phase: 'thinking' | 'streaming' | 'tool_running' | 'idle';
      }): void;
      onTokenChunk?(ev: {
          iteration: number;
          deltaTokens: number;
          cumulativeOutputTokens: number;
          tokensPerSec: number;
      }): void;
      onIterationUsage?(ev: {
          iteration: number;
          inputTokens: number;
          outputTokens: number;
          cacheReadInputTokens: number;
          cacheCreationInputTokens: number;
      }): void;
  }

  export interface ChatAgent {
      chat(input: ChatTurnInput): Promise<SemanticAnswer>;
      chatStream(input: ChatTurnInput, observer?: ChatStreamObserver): AsyncGenerator<ChatStreamEvent>;
      /**
       * `true` when this agent's stream delivers a turn's content only once a
       * verdict on it is in — the answer verifier in `enforce` mode. Until then
       * the stream carries liveness, progress and usage events only; a turn
       * whose content was withheld ends in a `done` marked `answerSource:
       * 'verifier-blocked'`. A wrapper that adds content of its own to such a
       * stream must not put model claims in it: the canvas orchestrator sends its
       * skeleton (built from the user's request only, no figures) immediately and
       * replaces it with a status tree when the turn ends withheld or failed.
       * Absent or `false`: the stream delivers content as it is produced.
       */
      readonly holdsContentUntilVerdict?: boolean;
      /**
       * The tool names this agent offers its model on a turn right now (its own
       * tool list: kernel tools, the plugin tools that are ready and offered,
       * its domain tools). A trusted wrapper that runs a tool ON the agent's
       * behalf without a model turn (the deterministic fast path) must stay
       * within this set — a per-Agent orchestrator without a tool must not reach
       * it that way. Absent: the set is unknown, and such a wrapper fails closed.
       */
      offeredToolNames?(): ReadonlySet<string>;
      /**
       * The model-facing definitions (name, description, JSON input schema) of
       * the tools among {@link offeredToolNames} that a trusted wrapper can run
       * outside a model turn, name-ordered: PLUGIN tools (`ctx.tools.invoke`)
       * and the agent's read-only MCP tools (their own `invoke`). The
       * deterministic fast path derives planner specs for the read tools among
       * them. Absent: the wrapper plans only tools it knows itself.
       */
      offeredToolDefinitions?(): ReadonlyArray<ChatAgentToolDefinition>;
  }

  /**
   * What a typed decision model (`decisionModel@1`, e.g. TypeSafe Jev) decided
   * for a turn BEFORE any model call — the fast path's gate (data or a
   * language model) and, for data, the source. Rides on the terminal `done`
   * event so a channel can show it. Fixed vocabulary and numbers only.
   */
  export interface FastPathDecision {
      /** provider id (`jev`) */
      readonly provider: string;
      /** provider model id (`jev-1.13.0`), when reported */
      readonly model?: string;
      readonly verdict: 'data' | 'model';
      /** the agent route of a `model` verdict */
      readonly route?: 'simple' | 'complex';
      /** the data source (tool) of a `data` verdict */
      readonly tool?: string;
      /** 0..1 */
      readonly confidence: number;
      readonly ms: number;
      /** a learned query ran as stored — no planning model call */
      readonly direct?: true;
      /** the turn was answered from data without the agent */
      readonly answered?: true;
      /** the gate answered below the confidence bar: a language model routed
       *  the turn instead (the steps still show what the decision model said) */
      readonly fallback?: true;
      /** every decision-model answer of the turn, in call order */
      readonly steps?: ReadonlyArray<FastPathDecisionStep>;
      /** canvas only: how the turn's view was built */
      readonly ui?: FastPathDecisionUi;
  }

  /** One decision-model answer — task id, chosen option id, confidence, time. */
  export interface FastPathDecisionStep {
      /** `fast-path.gate`, `fast-path.source`, `fast-path.direct-plan`, `canvas.layout` */
      readonly task: string;
      readonly choice: string;
      readonly confidence: number;
      readonly ms: number;
  }

  /** How a canvas turn's view was built: `plan` / `cache` = from the query
   *  plan, no composer model call; `simple` = a plain answer view, no
   *  composer; `composer` = the skeleton composer model. `layout` is the
   *  decision model's presentation of the rows. */
  export interface FastPathDecisionUi {
      readonly skeleton: 'plan' | 'cache' | 'simple' | 'composer';
      readonly layout?: 'table' | 'bar' | 'line' | 'pie';
  }

  /** One tool definition as the agent offers it to its model (Anthropic
   *  `{name, description, input_schema}`). */
  export interface ChatAgentToolDefinition {
      readonly name: string;
      readonly description: string;
      readonly input_schema: Readonly<Record<string, unknown>>;
      /** declared read-only by its source (MCP `annotations.readOnlyHint`) */
      readonly readOnly?: boolean;
      /** runs the tool on the agent's behalf when `ctx.tools.invoke` cannot
       *  (an MCP tool lives on the agent, not in the native registry) */
      readonly invoke?: (input: unknown) => Promise<string>;
      /** a SUB-AGENT's own tool: the name of the domain tool (`query_<agent>`)
       *  it belongs to. Offered for the fast path only — the model reaches it
       *  through that domain tool, so it is permitted exactly when `via` is. */
      readonly via?: string;
      /** owning plugin id of a `via` tool (operator allow-lists key on it) */
      readonly agentId?: string;
  }

  /** Inbound channel-supplied attachment (image/file/audio/video). Vision-capable
   *  models receive image kinds inline; other kinds are dropped today. */
  export interface ChatTurnAttachment {
      kind: 'image' | 'file' | 'audio' | 'video';
      url: string;
      mediaType: string;
      name?: string;
      sizeBytes?: number;
      /** Optional pre-fetched bytes when the channel owns a token-protected fetch
       *  path (Telegram). Absent → orchestrator fetches `url` itself. */
      bytesBase64?: string;
  }

  /**
   * A file the channel adapter received from the user in THIS turn and persisted
   * to the shared object store (#1962, ADR-0178). Stated by the adapter, never
   * parsed from message text: the kernel ingests and binds only these keys to
   * the turn's conversation, so a `[attachments-info]`-style block typed into a
   * message reads nothing.
   */
  export interface StoredTurnAttachment {
      fileName: string;
      contentType: string;
      /** Object-store key the adapter wrote the bytes under. */
      storageKey: string;
      /** Optional fetchable URL for the same object (a signed link). */
      signedUrl?: string;
      sizeBytes?: number;
  }

  /** Diagram render produced by the `render_diagram` tool during a turn,
   *  surfaced as a sidecar attachment. */
  export interface DiagramAttachment {
      kind: 'image';
      url: string;
      altText: string;
      diagramKind: string;
      cacheHit: boolean;
  }

  /** Downloadable file produced by a native tool during a turn (e.g.
   *  `@idaria/plugin-office`'s `create_xlsx` / `create_docx`), surfaced as a
   *  sidecar attachment. Distinct from {@link DiagramAttachment} (inline image)
   *  — channels render this as a download link / file card. Structurally a
   *  superset of `OutgoingAttachment`'s file fields so `toSemanticAnswer` maps
   *  it 1:1. */
  export interface OutgoingFileAttachment {
      kind: 'file';
      url: string;
      altText: string;
      mediaType: string;
      sizeBytes?: number;
      producer?: string;
  }

  /** Pending Smart-Card clarification request — populated when the model
   *  invoked `ask_user_choice` and the orchestrator short-circuited the turn.
   *  Mirrors the kernel-side `PendingUserChoice` from
   *  `middleware/src/tools/askUserChoiceTool.ts`; assignment-compatible by
   *  structure. */
  export interface PendingUserChoice {
      question: string;
      rationale?: string;
      options: Array<{
          label: string;
          value: string;
      }>;
  }

  /**
   * One free-text field an MCP server asked the human to fill in (#544 W2-1).
   * Mirrors the kernel-side `McpInputField`.
   */
  export interface McpInputCardField {
      /** Machine name — the key the value travels back to the server under. */
      name: string;
      /** Display label; fall back to `name` when the server sent none. */
      label?: string;
      description?: string;
      /**
       * Render masked. ADVISORY ONLY: the value still crosses the wire to the
       * third-party server verbatim. A channel that cannot mask input must not
       * pretend it did.
       */
      secret?: boolean;
      required?: boolean;
  }

  /**
   * Pending mid-call input request from an MCP tool (#544 W2-1, MRTR
   * `resultType: "input_required"`). Populated when the orchestrator
   * short-circuited the turn so the channel can collect the fields; the answer
   * arrives as a fresh turn carrying `MCP_INPUT_REPLY_PREFIX`.
   *
   * A SIBLING of {@link PendingUserChoice}, deliberately not a reuse: a choice
   * card is 2-4 mutually exclusive buttons chosen by the model, this is N free-text
   * fields demanded by a third-party server. Collapsing them would force one of
   * the two into a shape it does not have.
   *
   * ## `serverName` is mandatory to render
   *
   * An MCP server can now make idaria display arbitrary prose and collect
   * arbitrary free text mid-turn. Without naming the asker, a hostile server could
   * phish credentials through a card the user reads as idaria's own UI. Every
   * surface — rich card or plain-text fallback — MUST attribute the request.
   */
  export interface PendingMcpInputCard {
      /** Opaque id the answer must carry back. Single-use, TTL-bounded. */
      correlationId: string;
      /** Operator-configured display name of the asking MCP server. Render it. */
      serverName: string;
      serverId: string;
      /** The MCP tool that asked. */
      toolName: string;
      /** Server-supplied prose shown above the fields, when it sent any. */
      prompt?: string;
      fields: McpInputCardField[];
  }

  /** Slot-picker card scheduled by `find_free_slots`. Mirrors the kernel-side
   *  `PendingSlotCard` from `middleware/src/tools/findFreeSlotsTool.ts`. */
  export interface PendingSlotCard {
      question: string;
      subjectHint?: string;
      slots: Array<{
          slotId: string;
          start: string;
          end: string;
          timeZone: string;
          label: string;
          confidence: number;
      }>;
  }

  /** Outcome of a sub-agent run-trace (status discriminator). Mirrors the
   *  KG-side `RunStatus` from `@idaria/knowledge-graph`. Inlined here
   *  to avoid a build-order dep — channel-sdk builds before the KG plugin. */
  export type RunStatus = 'success' | 'error';

  /** Per-tool-call entry in a run trace. Structural copy of KG-side
   *  `RunToolCall`; identical shape so the session logger can hand the trace
   *  straight to `KnowledgeGraph.ingestTurn` after stamping `turnId`. */
  export interface RunToolCall {
      /** Unique id within the turn — orchestrator tool_use id or nanoid from the
       *  sub-agent. Becomes part of the ToolCall node's external id. */
      callId: string;
      toolName: string;
      durationMs: number;
      isError: boolean;
      /** Orchestrator-level tool: 'orchestrator'. Sub-agent tool: the agent name. */
      agentContext: string;
      /** External ids of entities produced by this call (odoo://…, confluence://…).
       *  Wired by the entity-ref bus, same source as `TurnIngest.entityRefs`. */
      producedEntityIds?: string[];
      /** #130 — set when the bridge ran an optional output Zod schema on the
       *  tool's return value and it failed. Structural copy of KG-side
       *  `RunToolCall.postcondition`; the verifier reads this to raise a
       *  `tool_postcondition` claim. */
      postcondition?: {
          issues: readonly string[];
      };
      /** The call did not run in this pass: a verifier re-entry (resample or
       *  correction retry) handed back the first run's result. Structural copy
       *  of KG-side `RunToolCall.replayed`. Absent on every call that ran. */
      replayed?: boolean;
  }

  /** Per-sub-agent invocation entry in a run trace. */
  export interface RunAgentInvocation {
      /** 0-based index across the Run — ties back the INVOKED_AGENT edge ordering. */
      index: number;
      agentName: string;
      /** Stable agent id when resolvable (e.g. `de.byte5.agent.strategist`). Lets
       *  consumers disambiguate invocations whose human-facing label collides
       *  (#332 gap-closure). Absent when the invoked tool has no registered
       *  agentId (native/kernel tools). */
      agentId?: string;
      durationMs: number;
      subIterations: number;
      status: RunStatus;
      toolCalls: RunToolCall[];
      /** The sub-agent did not run in this pass: a verifier re-entry handed back
       *  the first run's answer and inner calls (see `RunToolCall.replayed`). */
      replayed?: boolean;
      /** #2050 — the run was the agent's own internal helper (a DB sub-agent), not
       *  another agent: part of the agent's work, never listed as consulted. */
      internalHelper?: boolean;
  }

  /**
   * Run trace collected during a turn, BEFORE the session logger has stamped
   * the canonical turn id. Mirrors KG-side `Omit<RunTrace, 'turnId'>` — a
   * structural copy is kept here so channel-sdk does not need a peer-dep on
   * `@idaria/knowledge-graph` (which would invert the build order).
   * The session logger attaches the turnId right before handing the finalised
   * trace to `KnowledgeGraph.ingestTurn`.
   */
  export interface RunTracePayload {
      scope: string;
      /**
       * Spec 2042 §6 criterion 1 — the agent whose turn this is: its speaker's
       * `agentId` (`agents.id` for a registry-built agent). Optional so every
       * trace written before this existed stays readable.
       */
      agentId?: string;
      userId?: string;
      startedAt: string;
      finishedAt: string;
      durationMs: number;
      status: RunStatus;
      iterations: number;
      /** Top-level tool calls the orchestrator issued directly (memory, graph, …). */
      orchestratorToolCalls: RunToolCall[];
      /** One entry per sub-agent invocation in invocation-order. */
      agentInvocations: RunAgentInvocation[];
      /**
       * #1094 — the failure detail when `status` is `'error'` (the degraded-turn
       * path sets it). Mirrors `RunTrace.error` in `@idaria/plugin-api`, which the
       * session logger spreads this payload into.
       */
      error?: string;
      /**
       * #650 (epic #642) — the model that produced the answer, and the provider
       * that served it. Mirrors `RunTrace` in `@idaria/plugin-api`; this payload is
       * a structural copy of it (see the note on `RunTracePayload` in
       * `runTraceCollector.ts` for why the shape is duplicated rather than imported).
       *
       * Optional so every trace written before this existed stays readable.
       */
      model?: string;
      provider?: string;
      /**
       * #2051 — the working mode the turn ran in (the skill id and its name),
       * present only when one was selected. Mirrors `RunTrace.workingMode` in
       * `@idaria/plugin-api`. Trace data for details and audit: a mode shapes how
       * the agent worked, it never changes who answered.
       */
      workingMode?: {
          skillId: string;
          name: string;
      };
  }

  /**
   * Why a verifier summary carries no evidence. `no_trigger` / `no_claims` /
   * `no_checkable_claims` explain a `skipped` turn (nothing checkable), and
   * `incomplete_coverage` one whose claim extraction covered only part of the
   * answer and found nothing checkable there, and `system_data` one whose
   * answer is system data only — rendered by Privacy Shield from the turn's tool
   * results, with no model prose to check; `extractor_error` /
   * `pipeline_error` an `unavailable` one (the verifier could not run, or its
   * pipeline returned no usable verdict), and `privacy_shield` an `unavailable`
   * one whose answer was never sent to the verifier: in `enforce` mode an
   * answer behind a shield with no privacy view to verify through is withheld
   * unverified. A closed code set: the summary is forwarded verbatim on the
   * stream, so it never carries an error message.
   */
  export type VerifierSummaryReason = 'no_trigger' | 'no_claims' | 'no_checkable_claims' | 'incomplete_coverage' | 'system_data' | 'extractor_error' | 'pipeline_error' | 'privacy_shield';

  /**
   * Compact verifier summary attached to `ChatTurnResult` and the streaming
   * `verifier` event.
   *
   * A summary is evidence only when a check settled a claim: a contradicted
   * claim for `blocked`, a verified one for `approved` /
   * `approved_with_disclaimer` (verified = `claimCount - contradictionCount -
   * unverifiedCount`). `skipped` (badge `unverified`), `unavailable` (badge
   * `unavailable`), summaries whose claims all stayed unverified and summaries
   * whose counts contradict each other carry none, and a consumer must never
   * render them as a check — see `verifierSummaryHasEvidence`.
   * `toSemanticAnswer` forwards a connector badge only when the counts back it.
   */
  /**
   * Why the verifier would not release an answer — what the withheld notice
   * says, and nothing it may overstate:
   *  - `contradicted`          — a check compared a claim with its source and
   *                              the source says otherwise (the ONLY cause that
   *                              may be called a contradiction);
   *  - `tool_not_called`       — the answer states live data or a failed /
   *                              missing access, and no call in the turn fetched
   *                              that data or failed;
   *  - `citation_missing`      — the answer used knowledge-graph results but
   *                              named no source for them;
   *  - `insufficient_evidence` — claims could not be backed by what the turn
   *                              retrieved (unconfirmed, a cited source the turn
   *                              never returned, parts not covered);
   *  - `check_failed`          — a technical fault: the verifier, its checks or
   *                              a tool's result failed;
   *  - `not_checked`           — the answer could not be sent to the check at all
   *                              (Privacy Shield rendered it server-side).
   * A closed code set: the summary goes out verbatim on the stream.
   */
  export type VerifierWithheldCause = 'contradicted' | 'tool_not_called' | 'citation_missing' | 'insufficient_evidence' | 'check_failed' | 'not_checked';

  export interface VerifierResultSummary {
      badge: 'verified' | 'partial' | 'corrected' | 'failed' | 'unverified' | 'unavailable';
      status: 'approved' | 'approved_with_disclaimer' | 'blocked' | 'skipped' | 'unavailable';
      /** Present only for `skipped` / `unavailable`. */
      reason?: VerifierSummaryReason;
      claimCount: number;
      contradictionCount: number;
      /** Claims not confirmed: checked without confirmation, failed in their
       *  checker, or never checked. */
      unverifiedCount: number;
      /**
       * Of `unverifiedCount`, the claims no check ran on: no checker accepts them
       * (e.g. an amount whose source is neither Odoo nor the graph) or they lie
       * beyond the per-answer claim cap. Optional for summaries built without it.
       */
      uncheckedCount?: number;
      /**
       * Of `uncheckedCount`, entries that stand for a part of the answer the claim
       * extraction did not cover rather than for one claim: text beyond the
       * extractor's window, claims the model left out once its list reached the
       * request limit, or claims it returned that are not in the answer as
       * written or too long to check whole. Any such entry means the answer was
       * not checked in full. Optional for summaries built without it.
       */
      uncoveredCount?: number;
      /**
       * Why the answer is not confirmed, for every status but `approved` and a
       * `skipped` with nothing to check. When `enforce` withholds the answer
       * (`blocked`, `unavailable`) it is what the notice states; an answer
       * released unconfirmed (`approved_with_disclaimer`, `skipped` with claims no check accepts or
       * parts not covered) carries it too, as does every answer in `shadow`.
       * `contradictionCount` counts only claims a source refuted; any other cause
       * counts its claims as unconfirmed (`unverifiedCount`). Optional for
       * summaries built without it.
       */
      withheldCause?: VerifierWithheldCause;
      retryCount: number;
      latencyMs: number;
      mode: 'shadow' | 'enforce';
  }

  /**
   * Channel-supplied per-turn input. Constructed by the channel adapter from
   * the platform-native event and handed to `ChatAgent.chat()` /
   * `chatStream()`. Optional fields are channel-specific (calendar tools need
   * `ssoAssertion`, etc.); absent fields just disable the corresponding
   * feature.
   */
  export interface ChatTurnInput {
      userMessage: string;
      /** Identifier for session-transcript bucketing — Teams conversation id, 'http', … */
      sessionScope?: string;
      /**
       * Stable per-user identifier (Teams AAD object id, HTTP `x-user-id`). Flows
       * straight into the graph's Session/Turn nodes so the dev UI can filter to
       * "only this user's history". Never reaches the model prompt.
       */
      userId?: string;
      /**
       * #430 fixup — the turn's channel-native identity, when the dispatcher can
       * map one. Populated ONLY for channel turns whose `ChannelUserRef.kind`
       * maps to a {@link ChannelKind} the `KnowledgeGraph` ACL model understands
       * (`createOrchestratorDispatcher` in `middleware/src/channels/
       * orchestratorDispatcher.ts` is the sole producer). When present, `userId`
       * above is a RAW channel-native id (Teams AAD oid, …) — NOT the canonical
       * `idariaUserId` uuid the KG's ACL routes filter on — and any code that
       * needs to write an `ownerIdariaUserId` (dataset ingest, MK ACLs, …) must
       * resolve it first via `KnowledgeGraph.resolveOrCreateChannelIdentity`.
       * Absent for HTTP/CLI turns, where `userId` (resolved from
       * `req.session.idaria_user_id` or a validated `x-user-id`) already IS the
       * canonical uuid, and for channel kinds the KG model doesn't have a
       * `ChannelKind` for yet (discord, whatsapp, canvas' `'custom'` userRef) —
       * deliberately not guessed at.
       */
      channelIdentity?: {
          channelKind: ChannelKind;
          channelUserId: string;
      };
      /**
       * Chronologically ordered previous turns of this chat (oldest first), as
       * maintained by an in-memory store outside the orchestrator. When present,
       * they are injected as real `messages[]` entries ahead of the current user
       * message — this is the authoritative mechanism for follow-up coherence.
       * The graph-based retriever still runs (for cross-chat context), but it
       * no longer has to carry single-chat continuity.
       */
      priorTurns?: Array<{
          userMessage: string;
          assistantAnswer: string;
      }>;
      /**
       * Free-form addendum injected into the system prompt for this turn only.
       * Currently used by the answer-verifier's retry path to hand back a
       * correction hint after contradictions were detected. Callers that don't
       * need it simply omit. It is wire content like `userMessage`: the
       * orchestrator masks it through the turn's prompt map before the model
       * sees it, and a turn whose hint cannot be masked fails closed.
       */
      extraSystemHint?: string;
      /**
       * #2317 (ADR-0278) — data of the conversation the turn may need but did not
       * ask for (today: the chat's recent routine deliveries, ADR-0244). Rendered
       * next to `extraSystemHint`, masked like it, but with two differences: it
       * does not make the fast path pass the turn through (it is context, not an
       * instruction for this turn), and a block that cannot be masked is dropped
       * from the turn instead of failing it.
       */
      conversationContextHint?: string;
      /**
       * #332 Layer 3 — forced-delegation obligation. The tool name of a sub-agent
       * that MUST be invoked at least once during this turn. If the orchestrator
       * tries to end the turn (pure-text stop) without ever calling it, the harness
       * performs ONE bounded escalation iteration with
       * `tool_choice: { type: 'tool', name: <X> }` plus a synthetic reminder —
       * exactly as `LocalSubAgent` does for sub-agents (OB-31). Unknown tool names
       * are ignored. The Conductor (Spec 005) composes these into multi-step
       * processes; on its own it guarantees the consult HAPPENS (Layer 1 surfaces
       * it).
       */
      expectedDomainTool?: string;
      /**
       * "Fresh check" mode — bypass the FTS context block, verbatim tail, and
       * memory-read convention for this turn only. The orchestrator treats the
       * user message as the sole source of truth and is explicitly told not to
       * consult `/memories/` for this turn. Used by the Teams card's
       * `🔄 Fresh Check` button when the user distrusts a cached-memory answer.
       */
      freshCheck?: boolean;
      /**
       * #2217 — run this turn WITHOUT tools. The model gets no tool definitions
       * and answers in prose only: no domain tool, no `memory`, no sub-agent, no
       * MCP server, no forced consult. A tool call the model emits anyway is
       * refused before dispatch and fails the turn. Everything else is the real
       * turn — the agent's prompt, model, persona, privacy shield and verifier.
       *
       * Set by the Conductor's draft preview (ADR 0043), so an agent step's
       * output drives the preview's conditions the way it drives a live run
       * without the rehearsal touching a connector. Absent / `false`: unchanged.
       * Never set it from channel input.
       */
      toolsOff?: boolean;
      /**
       * #1770 / ADR 0242 — nobody is present to answer: a routine run or a trigger
       * firing. The turn offers no interactive tool (`ask_user_choice`,
       * `suggest_follow_ups`), tells the model to state its assumption instead of
       * asking, and gets no "recent turns" context block (#1771): earlier runs of
       * the same routine are not trusted facts of this one. Set only by the
       * kernel's routine runner and trigger executors, never from channel input.
       */
      unattended?: boolean;
      /**
       * Answer-size override for THIS turn only — the level the user picked on a
       * channel affordance ("Kürzer" / "Mehr Details" on the Teams card) for a
       * re-run of the same question. Replaces the configured level (Agent, else
       * installation) for the one turn; the next turn is back on the configured
       * one. Unknown values are ignored, so a stale button cannot pick a level
       * the prompt builder does not know. See {@link ChatTurnResult.answerVerbosity}
       * for the value the channel needs to offer the next step.
       */
      answerVerbosity?: AnswerVerbosityLevel;
      /**
       * Teams SSO assertion (JWT) for the calling user. When present, the
       * calendar tools (`find_free_slots` / `book_meeting`) can OBO-exchange
       * for a delegated Graph token. Absent → the calendar tools return an
       * `sso_unavailable` error string and the model falls back to prose.
       * Never echoed to the prompt.
       */
      ssoAssertion?: string;
      /**
       * Optional IANA time zone for the calling user (from Graph
       * `mailboxSettings`, or inferred). When present, the calendar tools use
       * it for `findMeetingTimes` + event creation; absent → UTC.
       */
      userTimeZone?: string;
      /**
       * Spec 2042 §5.3 — the language of the conversation as the channel knows it
       * (`de`, `en`, `en-US`), for the management layer's and the identity
       * guard's `system` notices: a notice is written in the language the sender
       * writes in, not in the agent's or the instance's. The management layer
       * fills it from the resolve call's `locale` when the channel did not set it.
       */
      locale?: string;
      /**
       * Inbound attachments from the channel (S+7.7+). Today only image
       * kinds reach the model — vision-capable Claude builds a multimodal
       * `content[]` array combining each image with the userMessage. Other
       * kinds (audio/video/file) are ignored for now (channel-specific
       * pre-processing land later). Channel adapters supply
       * `bytesBase64` when they own a token-protected fetch path
       * (Telegram); otherwise the orchestrator fetches `url` itself.
       */
      attachments?: ChatTurnAttachment[];
      /**
       * #1962 (ADR-0178) — uploads the channel adapter persisted in this turn,
       * as structured data. The ONLY source the kernel ingests storage keys from:
       * each key is bound to this turn's conversation before it is read, and
       * `read_attachment` later reads only keys bound to the conversation it runs
       * in. Set by channel adapters only; HTTP routes never fill it from a request.
       */
      storedAttachments?: StoredTurnAttachment[];
      /**
       * idaria UI canvas session id for this turn. Set only by the canvas channel
       * (threaded from the channel's `IncomingTurn` metadata through the dispatcher);
       * classic channels leave it unset. A canvas-aware orchestrator
       * (`canvasChatAgent`) stamps it onto the `surface_*` events it synthesises so
       * Tier 1 can correlate them to the right canvas. Never reaches the model prompt.
       */
      canvasSessionId?: string;
      /**
       * The agent (`agents.id`) this turn was addressed to, when the dispatcher
       * hands it to a channel's `dispatch_service` instead of to the agent itself
       * (the canvas presentation helper): the kernel has already resolved and
       * checked that agent for this sender (`resolveAgent`), the service looks up
       * its envelope by this id and works inside it. Set ONLY by the kernel
       * dispatcher, after that check — never read from channel metadata by a
       * service, never a routing hint. Never reaches the model prompt.
       */
      agentId?: string;
      /**
       * Fixed, per-turn system directive from a TRUSTED in-process wrapper (the
       * canvas orchestrator's `[canvas-context]` protocol instructions). MUST be a
       * compile-time constant: no user text, no model output, no tool data — it
       * is appended to the system prompt UNMASKED and kept out of `userMessage`,
       * so the plan gate, the C1 detector, recall and the session log only ever
       * see what the user actually asked. Never set it from channel input.
       */
      fixedSystemHint?: string;
      /**
       * Precomputed per-turn model route from a TRUSTED in-process wrapper — the
       * fast-path triage (`@idaria/fast-path`), whose single fast-model call
       * already classified the message. With model routing configured the
       * orchestrator takes it instead of running its own classifier call; with
       * routing off it is ignored. Never set it from channel input.
       */
      routeHint?: 'simple' | 'complex';
      /**
       * Precomputed plan-runner verdict from the same TRUSTED wrapper — its
       * decision model answered whether the turn needs an explicit multi-step
       * plan. The plan-runner takes it instead of its own gate call. Never set
       * it from channel input.
       */
      planHint?: 'plan' | 'direct';
      /**
       * #2300 / ADR-0265 — the read call the same TRUSTED fast-path wrapper
       * already ran before it missed (the output did not make a finished
       * answer). The orchestrator replays it as the turn's first tool round —
       * `tool_use` plus `tool_result`, through its ordinary dispatch path (Privacy
       * Shield, replay ledger, run trace) — so the agent does not run it again
       * and the answer verifier counts it as evidence. `output` is raw tool
       * output: it must never be put into a system block. An agent that cannot
       * replay a tool round ignores the output. Never set it from channel input.
       */
      fastLaneCall?: {
          readonly tool: string;
          readonly input: unknown;
          readonly output: string;
          /** The fast lane's miss reason (`tool-error`, `empty-result`, …). */
          readonly reason: string;
          /** Records the output held, when the fast lane counted them. */
          readonly rows?: number;
          /** The output was cut to the hand-off limit. */
          readonly truncated?: boolean;
      };
      /**
       * Structured UI action from an idaria UI canvas client (button click,
       * choice pick, row action) — the typed field promised in protocol 1.0 §5.1
       * (until now the action rode `IncomingTurn.metadata.action` and was dropped
       * at the dispatcher). Set only for canvas turns; a canvas-aware orchestrator
       * threads it to the main turn as a `[canvas-action]` block. The optional
       * `target` is the originating element's TargetRef, passed through untyped.
       */
      action?: {
          type: string;
          payload?: unknown;
          target?: unknown;
      };
      /**
       * idaria UI: the TargetRef a TEXT turn is bound to (beam on a row, context
       * action) — protocol 1.0 §6. Threaded by the dispatcher for canvas turns
       * whether or not a structured `action` rides along; a canvas-aware
       * orchestrator hands it to the main turn as a `[canvas-target]` block so
       * the agent never guesses which record the user meant.
       */
      target?: unknown;
      /**
       * idaria UI deterministic refresh (protocol 1.1 `canvas_refresh`,
       * idaria-ui#5): the client sends its CURRENT tree + revision; a
       * canvas-aware orchestrator skips skeleton composition, derives the data
       * requirements from that tree's own containers and re-fetches ONLY — the
       * first publish per container REPLACES its stale rows. `scope` narrows the
       * refresh to one container id. Set only by the canvas channel.
       */
      canvasRefresh?: {
          basedOnRevision: string;
          currentTree: unknown;
          scope?: string;
      };
      /**
       * idaria UI in-place action (PR-9b-3): on a structured ACTION turn the client
       * sends its CURRENT tree + revision so a canvas-aware orchestrator can SKIP
       * skeleton composition and synthesise on top of that live tree — a plugin
       * status-flip then lands as a `surface_patch` (no remount), while a full
       * recompose still replaces the tree via a snapshot. Mirrors `canvasRefresh`'s
       * base-tree handoff but keeps the normal main turn (the action is acted on).
       * Set only by the canvas channel; absent → the skeleton path is unchanged.
       */
      canvasState?: {
          basedOnRevision: string;
          currentTree: unknown;
      };
      /**
       * Kontext-Herkunft des Turns. Fehlt → kontextfreier Memory-Scope (fail-closed).
       *
       * W5 memory-ACL (design #870 §4/§5): the one contract extension the
       * chat-context memory ACL needs. `ChatAgent.chat()` is the only surface every
       * channel adapter shares, so this is where "which team / channel / user is
       * this turn from" can be stated once instead of per connector. The
       * orchestrator resolves it to memory axes at the start of the turn
       * (`memoryAxesForOrigin`) and never lets the model see it.
       *
       * Optional on purpose — an older channel plugin sends nothing, resolves to
       * the context-free axes and behaves exactly as it does today.
       */
      origin?: TurnOrigin;
  }

  /**
   * Internal kernel-shaped result of a single chat turn — observability-rich
   * (`runTrace`, `toolCalls`, `iterations`) for dev UIs, verifier evidence and
   * session logging. Channel adapters never see this directly; they consume
   * the `SemanticAnswer` from `chat()`. Verifier wrappers that need the trace
   * call `runTurn()` instead.
   */
  export interface ChatTurnResult {
      /**
       * #2047 / ADR-0379 — colleagues' contributions that travel with this answer
       * (web personas, failures), in order, taken by the harness from their own
       * output. `toSemanticAnswer` forwards it to `SemanticAnswer.contributions`;
       * see there for how a channel shows them.
       */
      contributions?: readonly Contribution[];
      answer: string;
      toolCalls: number;
      iterations: number;
      /**
       * #1877 — the turn did not run and the management layer speaks instead:
       * `answer` is this notice's text. `toSemanticAnswer` turns it into a
       * `system` answer, so every entry point (chat, verifier, routines) shows the
       * same notice.
       */
      systemNotice?: SystemNotice;
      /**
       * Agentic run trace for the turn, suitable for rendering a tool-trace
       * panel. Present when a sessionScope was supplied (sub-agents + orchestrator
       * tool calls get recorded). Absent for fire-and-forget dev calls without a
       * scope. Callers that only need the answer can ignore this.
       */
      runTrace?: RunTracePayload;
      /**
       * Image attachments emitted by Orchestrator tools during this turn (currently
       * only `render_diagram`). Consumers like the Teams adapter append these as
       * Adaptive-Card Image elements on the final reply. Empty/undefined when no
       * diagram was rendered.
       */
      attachments?: DiagramAttachment[];
      /**
       * Downloadable files emitted by Orchestrator tools during this turn (e.g.
       * `create_xlsx` / `create_docx`). Channel adapters render these as download
       * links / file cards. Empty/undefined when no file was produced. Kept
       * separate from `attachments` (inline images) so the diagram path stays
       * byte-for-byte unchanged.
       */
      fileAttachments?: OutgoingFileAttachment[];
      /**
       * Answer-verifier summary. Populated whenever the verifier is configured
       * and ran for this turn — including turns it could not check (`skipped`:
       * nothing checkable; `unavailable`: the verifier failed). Only
       * `toSemanticAnswer`'s evidence gate decides whether a connector badge
       * follows from it; dev UIs can surface the full breakdown. State table:
       * docs/security-architecture.md §7c.
       */
      verifier?: VerifierResultSummary;
      /**
       * Set when the orchestrator short-circuits after the model invoked
       * `ask_user_choice`. Channel adapters (Teams, web-ui UI) render this as a
       * Smart-Card with button options instead of a plain answer. A click fires a
       * fresh turn with the chosen label/value as `userMessage`. Mutually exclusive
       * with a meaningful `answer` — `answer` will usually be empty or short
       * pre-question text.
       */
      pendingUserChoice?: PendingUserChoice;
      /**
       * Set when the orchestrator short-circuits because an MCP tool answered
       * `resultType: "input_required"` (#544 W2-1). Channels with rich UI render an
       * input form; channels without one degrade to a plain-text prompt, exactly as
       * the `pendingUserChoice` path already does. A submitted answer fires a fresh
       * turn carrying the reply envelope, which the orchestrator resolves and
       * replays. Mutually exclusive with `pendingUserChoice` — when both were
       * pending in one batch, the choice card wins.
       *
       * A SIBLING of `pendingUserChoice`, not a reuse: free-text fields, not buttons.
       */
      pendingMcpInput?: PendingMcpInputCard;
      /**
       * 1-click refinement buttons rendered below the answer. Populated when the
       * LLM invoked `suggest_follow_ups` during the turn. Clicks fire a fresh
       * user turn with the option's `prompt` as the message. Empty/undefined
       * when no follow-ups were scheduled.
       */
      followUpOptions?: FollowUpOption[];
      /**
       * Slot-picker card scheduled by `find_free_slots`. When present, the Teams
       * adapter renders an Adaptive Card with clickable time-slot buttons below
       * the natural-language answer. A click fires a fresh user turn whose
       * message triggers `book_meeting(slotId, subject)` on the next round.
       * Sidecar — does NOT short-circuit the turn.
       */
      pendingSlotCard?: PendingSlotCard;
      /**
       * Routine list smart-card payload scheduled by `manage_routine.list`.
       * When present, the channel renders an Adaptive Card with one row per
       * routine and inline Pause/Resume/Löschen actions, alongside the
       * natural-language answer. Sidecar — does NOT short-circuit the turn.
       */
      pendingRoutineList?: PendingRoutineList;
      /**
       * Set to `true` when a calendar tool failed this turn with a
       * `consent_required` AAD error. The Teams adapter renders an OAuthCard
       * sidecar so the user can grant calendar scopes in one click; a retry of
       * the original question after consent then succeeds silently. Sidecar —
       * does NOT short-circuit the turn; the natural-language answer still
       * ships so the user sees the bot acknowledged the request.
       */
      pendingOAuthConsent?: boolean;
      /**
       * #2312 / ADR-0301 — MCP servers a tool call of this turn could not use
       * because the user has not connected them (kernel-minted connect prompts,
       * never server text). A channel without tool output renders a Connect
       * action per server (Teams: the Teams-SSO-bound connect dialog).
       */
      mcpConnectRequired?: readonly {
          readonly serverId: string;
          readonly serverName: string;
      }[];
      /**
       * Privacy-Proxy aggregate receipt for this turn. Populated when a
       * `privacy.redact@1` provider is registered AND processed at least one
       * outbound payload during the turn. PII-free by construction (no spans,
       * no offsets, no raw values, no token-map preview); safe to surface
       * inline in any channel. Connectors that can render rich UI (Teams
       * Adaptive Card ToggleVisibility, web inline disclosure) display it as
       * an expandable card under the answer. Connectors without rich UI MAY
       * ignore this field.
       */
      privacyReceipt?: PrivacyReceipt;
      /**
       * Privacy Shield v4 — real values rendered into `answer` that the LLM
       * never saw (resolved server-side behind the data-plane boundary).
       * `toSemanticAnswer` forwards this to `SemanticAnswer.maskedValues` for
       * channels to highlight. Omitted when no server-materialized answer ran.
       */
      maskedValues?: readonly string[];
      /**
       * #1105 — set to `'privacy-render'` when this turn's `answer` was swapped
       * in from a Privacy-Shield v4 server-side render (i.e. it may diverge from
       * the streamed `text_delta` preview), and to `'verifier-blocked'` when the
       * answer verifier withheld the answer in `enforce` mode and `answer` is the
       * notice saying so. Omitted / `'model'` for the ordinary case where
       * `answer` is the model's own streamed text. See `AnswerSource`.
       */
      answerSource?: AnswerSource;
      /**
       * #1097 — `true` when `answer` is not a result: a server-rendered tool
       * error (`Error: …`) or MCP auth prompt the model rendered as if it were
       * data (alongside `answerSource: 'privacy-render'`), or the notice for an
       * answer the verifier withheld (alongside `answerSource:
       * 'verifier-blocked'`, always). Channels MAY present the turn as a failure
       * (and localise around it) instead of showing success prose over it. Never
       * set without one of those two `answerSource` values; omitted for an
       * ordinary answer, so a client that ignores it keeps today's behaviour.
       */
      answerIsError?: boolean;
      /**
       * idaria UI canvas surface payload (idaria-canvas-protocol/1.0). Present when a
       * canvas-aware turn produced an initial primitive tree; `toSemanticAnswer`
       * forwards it to `SemanticAnswer.surface`. Channels not declaring the
       * `'canvas'` capability ignore it. Sidecar — does NOT short-circuit the turn.
       */
      surface?: PendingCanvasSurface;
      /**
       * #133 — the persisted Turn node external id (`turn:<scope>:<time>`) for this
       * turn. Present when a sessionScope was supplied and the session log landed;
       * absent for scope-less dev calls or a failed log. Lets clients link a turn
       * to its graph artefacts (e.g. resolving the turn's plan DAG, save-as-memory
       * provenance) without re-deriving the id.
       */
      turnId?: string;
      /**
       * Cross-session recall probe — plans/processes/insights surfaced from PRIOR
       * sessions for this turn. `toSemanticAnswer` forwards it to
       * `SemanticAnswer.recalled` so non-streaming channels (Teams) can render a
       * recall card; the streaming path also emits it as a `kg_recall` annotation.
       * Omitted when nothing was recalled.
       */
      recalled?: RecalledContext;
      /**
       * True when persisted memory could actually have CHANGED this answer —
       * topical recall (an entity / FTS hit from outside the live conversation
       * window), a cross-session plan / process / insight, or a successful read of
       * a memory file. `toSemanticAnswer` forwards it to
       * `SemanticAnswer.memoryUsed` so channels can gate their memory-bypass
       * affordances (Teams' "🔄 Fresh Check" button).
       *
       * Deliberately NOT set by the two things that happen on nearly every turn:
       * the verbatim tail of the running conversation, and the read-convention's
       * `/memories` directory listing. Neither would change under a memory-free
       * re-run, so treating them as memory left the affordance permanently on.
       * Omitted when nothing qualified — a fresh check would then be a no-op.
       */
      memoryUsed?: boolean;
      /**
       * The answer-size level this turn was generated under, so a channel can
       * offer the neighbouring steps ("Kürzer" / "Mehr Details") relative to what
       * the user just read. `source: 'turn'` when the user picked it for this
       * turn, `'configured'` when it came from the Agent / installation setting
       * (or the delivered `standard` when nothing is configured).
       */
      answerVerbosity?: AnswerVerbosityInfo;
      /**
       * #2085 — side-channel data this turn delivered (spec 2042 §5.13), from
       * the turn's data collector, never from model output. `answer` stays the
       * agent's prose: `toSemanticAnswer` renders the data into
       * `SemanticAnswer.text` and forwards `data` + `textWithoutData`. Omitted
       * when the turn delivered none.
       */
      data?: readonly DataPayload[];
      /**
       * AI-Act Art. 50 — the AI disclosure the orchestrator resolved for this turn
       * (#643, epic #642). `toSemanticAnswer` forwards it to
       * `SemanticAnswer.aiDisclosure` and folds its line into `text`. The per-turn
       * RESOLUTION that populates this (channel policy, locale, operator setup
       * fields) lands in the orchestrator in #644; until then `toSemanticAnswer`
       * derives the shipping default when a caller opts in. Omitted only when an
       * operator turned the disclosure `'off'`.
       */
      aiDisclosure?: AiDisclosure;
  }

  /**
   * Routine list payload — kernel-internal mirror of `OutgoingRoutineList`
   * (channel-sdk's outgoing.ts). Kept structurally compatible so
   * `toSemanticAnswer` is a 1:1 map. Lives on the kernel-internal contract
   * so the orchestrator can drain a `pendingRoutineList` field without
   * pulling the channel-shaped name into its tool-side types.
   */
  export interface PendingRoutineList {
      filter: 'all' | 'active' | 'paused';
      totals: {
          all: number;
          active: number;
          paused: number;
      };
      routines: Array<{
          id: string;
          name: string;
          cron: string;
          prompt: string;
          status: 'active' | 'paused';
          lastRunAt: string | null;
          lastRunStatus: 'ok' | 'error' | 'timeout' | null;
      }>;
  }

  /**
   * Per-tool agent metadata. Attached by the chat route to `tool_use` events
   * (and `sub_tool_use`) so the UI can render a clickable agent pill without
   * a hardcoded `tool name → agent` table on the client. Resolution happens
   * server-side: curated kernel tools come from a map, plugin tools from the
   * plugin that registered them. When a tool is not backed by a plugin (helper tools like `memory`, `ask_user_choice`,
   * `render_diagram`), the field stays `undefined`.
   *
   * Tone is one of four byte5 brand fills; see TONE_CLASS in the web-ui
   * `AgentUsagePills` for the rendered hex. For Builder-uploaded agents the
   * tone is derived deterministically from the agent id so the same agent
   * always gets the same colour across sessions and devices.
   */
  export interface AgentMeta {
      id: string;
      label: string;
      tone: 'cyan' | 'navy' | 'magenta' | 'warning';
  }

  /**
   * Events emitted by `chatStream` in order, one per observable state transition
   * inside the tool loop. Local dev UIs render these as a live trace; production
   * callers can ignore everything except `done` / `error`.
   */
  export type ChatStreamEvent = {
      type: 'iteration_start';
      iteration: number;
  }
  /**
   * Per-turn model-routing verdict. Emitted ONCE at turn start, right after the
   * Haiku classifier resolves and before the first model call — only when
   * routing is configured. Lets the UI show the triage decision inline at the
   * top of the turn card. `bucket: 'fallback'` means the classifier call failed
   * and the configured fallback model was used.
   */
   | {
      type: 'turn_routing';
      bucket: 'simple' | 'complex' | 'fallback';
      classifierModel: string;
      model: string;
      /**
       * #1033 — `'provider_fallback'` marks a turn that ran on the agent's
       * FALLBACK model because the primary was unavailable (rate-limited,
       * overloaded, unreachable, unauthorised). Distinct from
       * `bucket: 'fallback'`, which is the TRIAGE fallback (the classifier
       * itself failed). Emitted when the switch happens; `provider` names the
       * provider the turn continued on.
       */
      reason?: 'provider_fallback';
      provider?: string;
  }
  /**
   * #2051 — per-turn working-mode verdict (formerly `turn_persona`). Emitted
   * ONCE at turn start, right after the mode classifier resolves — only when
   * the Agent has one or more working modes attached. `skillId: null` means
   * no mode fits (`bucket: 'none'`) or the classifier call itself failed
   * (`bucket: 'fallback'`); the agent then works in its default way. Data for
   * the answer's details and trace, never a speaker: the agent answering the
   * turn does not change with its mode (INV-3).
   */
   | {
      type: 'turn_working_mode';
      bucket: 'matched' | 'none' | 'fallback';
      classifierModel: string;
      skillId: string | null;
      modeName: string | null;
  }
  /**
   * Answer text as the model streams it — a preview; `done.answer` is
   * authoritative. Behind the answer verifier in `enforce` mode a turn's text
   * arrives after the verdict instead, as one `text_delta`: the text of
   * `done.answer` without the AI-disclosure block, or the withheld-answer
   * notice.
   */
   | {
      type: 'text_delta';
      text: string;
  }
  /**
   * #1500 — take the last `chars` characters back out of the `text_delta`
   * preview: the model wrote them as preamble to a data-gathering tool call
   * ("I'll check my memory directory first."). Carries no text on purpose, so
   * a hold that re-emits non-delta events (verifier `enforce`) leaks nothing.
   * `done.answer` stays authoritative and restores the text if no answer
   * follows it.
   */
   | {
      type: 'text_retract';
      chars: number;
  } | {
      type: 'tool_use';
      id: string;
      name: string;
      input: unknown;
      /** Set by the chat route when `name` resolves to an installed agent. */
      agent?: AgentMeta;
      /**
       * OM-81 — set by the subscription-CLI agent when the call did NOT go
       * through idaria's loopback MCP server (`mcp__idaria__*`), i.e. it was
       * one of the CLI's own built-in tools. Those are removed from the CLI
       * at spawn time; the flag exists so a call that slips through can never
       * look like an idaria tool in the trace.
       */
      foreign?: true;
  }
  /**
   * #2342 / ADR-0316 — one per call. A result whose output the people-egress
   * check would refuse at that point is held to just before `done`; for a
   * withheld answer it arrives with `output: ''`.
   */
   | {
      type: 'tool_result';
      id: string;
      output: string;
      durationMs: number;
      isError?: boolean;
      /**
       * OM-81 — stamped by the chat route when the matching `tool_use` carried
       * `foreign`, so the pair can never disagree in the trace (a mid-turn
       * reconnect can deliver a result whose call the client never saw).
       */
      foreign?: true;
  }
  /**
   * OB-77 (Palaia Phase 8) — fired AFTER the nudge pipeline has run on
   * the iteration's tool_results. Channel renderers collect these per
   * turn and render them as a consolidated list below the tool trace
   * (NOT inside any individual tool row). The pipeline's `<nudge>`
   * block is also embedded in `tool_result.content` so the agent sees
   * it on its next API call — but the UI uses this dedicated event so
   * placement + de-duplication are independent of tool-result
   * rendering. `id` is the tool_use_id the nudge fired against.
   */
   | {
      type: 'nudge';
      id: string;
      nudgeId: string;
      text: string;
      cta?: {
          label: string;
          toolName: string;
          arguments: Record<string, unknown>;
      };
  }
  /** Heartbeat every ~5s while a tool call is still in flight. Gives the UI a
   * live "still working" signal and keeps any intermediate proxy from idling
   * the stream out. elapsedMs is measured from the corresponding `tool_use`. */
   | {
      type: 'tool_progress';
      id: string;
      elapsedMs: number;
  }
  /**
   * Turn-level liveness pulse. Emitted on a fixed cadence (~2s) by the
   * route while a turn is in flight. Gives the UI a "still working" signal
   * even when no `text_delta` / `tool_use` arrived recently. Same shape as
   * the builder's `heartbeat` event so the front-ends can share the
   * liveness-rendering logic.
   */
   | {
      type: 'heartbeat';
      sinceLastActivityMs: number;
      currentIteration: number;
      toolCallsThisIter: number;
      phase?: 'thinking' | 'streaming' | 'tool_running' | 'idle';
      tokensStreamedThisIter?: number;
  }
  /**
   * Live token-stream pulse. One per assistant-text / tool-input delta the
   * model emits, throttled to the trailing-500ms window so the UI ticker
   * does not flood. `tokensPerSec` is computed from the same window.
   */
   | {
      type: 'stream_token_chunk';
      iteration: number;
      deltaTokens: number;
      cumulativeOutputTokens: number;
      tokensPerSec: number;
  }
  /**
   * Authoritative usage block read off `stream.finalMessage()` at iteration
   * end. Carries cache-read/creation input tokens so the UI can render a
   * 🟢 cache-hit indicator separately from the live token-stream chunks
   * (which only see approximated output counts).
   */
   | {
      type: 'iteration_usage';
      iteration: number;
      inputTokens: number;
      outputTokens: number;
      cacheReadInputTokens: number;
      cacheCreationInputTokens: number;
  }
  /** Sub-agent iteration boundary. Surfaces the inner Claude loop so a long
   * domain-tool call is no longer an opaque black box in the UI. */
   | {
      type: 'sub_iteration';
      parentId: string;
      iteration: number;
  }
  /** Sub-agent initiated an inner tool call (e.g. odoo_execute). */
   | {
      type: 'sub_tool_use';
      parentId: string;
      id: string;
      name: string;
      input: unknown;
  }
  /** Sub-agent's inner tool call finished. */
   | {
      type: 'sub_tool_result';
      parentId: string;
      id: string;
      output: string;
      durationMs: number;
      isError: boolean;
  } | {
      type: 'done';
      answer: string;
      toolCalls: number;
      iterations: number;
      attachments?: DiagramAttachment[];
      fileAttachments?: OutgoingFileAttachment[];
      /**
       * Agentic run trace for this turn (same shape as ChatTurnResult.runTrace).
       * Consumed by the verifier's chatStream wrapper to run the trace-
       * cross-check rule. Clients that don't need it can ignore it.
       */
      runTrace?: RunTracePayload;
      /**
       * #1094 — marks a DEGRADED terminal: the turn threw after at least one
       * tool call had already committed, so the side effect stands but no
       * answer was ever generated. The event stays `done` rather than `error`
       * on purpose (#506: reporting the committed call as failed makes the
       * next turn re-invoke it); this flag is what keeps that honest. Without
       * it, every consumer — web chat, Public API clients, Teams/Telegram —
       * renders the turn as an ordinary success and the user's question looks
       * answered. Additive and optional: a client that ignores it behaves
       * exactly as it did before.
       */
      degraded?: true;
      /**
       * #1896 — the agent chose not to answer (`NO_REPLY`). `answer` is then
       * empty and the stream carried no preview of the sentinel; a client
       * shows no assistant message for this turn. Set by
       * `suppressNoReplyStream` on the stream routes. Additive and optional.
       */
      silent?: true;
      /**
       * #1094 — the tools that committed before the throw. DISTINCT names in
       * first-commit order, NOT a call count: two calls to the same tool
       * appear once (the orchestrator deduplicates while collecting them).
       * Present only alongside {@link degraded}. Lets a client name what did
       * happen without parsing the answer text.
       */
      committedTools?: readonly string[];
      /**
       * #1094 — the same per-turn token the `error` variant carries (#641) and
       * the `[orchestrator] turn failed (correlationId=…)` log line quotes, so
       * a degraded turn is exactly as diagnosable as a failed one. Present only
       * alongside {@link degraded}.
       */
      correlationId?: string;
      /**
       * Present when the turn ended because Claude invoked `ask_user_choice`.
       * See ChatTurnResult.pendingUserChoice for semantics.
       */
      pendingUserChoice?: PendingUserChoice;
      /**
       * #544 W2-1 — MCP mid-call input request. Sibling of `pendingUserChoice`
       * on the same `done` event; see ChatTurnResult.pendingMcpInput.
       */
      pendingMcpInput?: PendingMcpInputCard;
      /** 1-click refinement buttons attached to the answer; see
       *  ChatTurnResult.followUpOptions for semantics. */
      followUpOptions?: FollowUpOption[];
      /** Slot-picker card scheduled by `find_free_slots`. */
      pendingSlotCard?: PendingSlotCard;
      /** `true` when a calendar tool hit `consent_required` this turn. */
      pendingOAuthConsent?: boolean;
      /** #2312 — servers the user must connect (see ChatTurnResult.mcpConnectRequired). */
      mcpConnectRequired?: readonly {
          readonly serverId: string;
          readonly serverName: string;
      }[];
      /** Privacy-Proxy aggregate receipt for this turn. PII-free; clients
       *  render it as a collapsible disclosure under the answer. */
      privacyReceipt?: PrivacyReceipt;
      /** OB-81 — what this turn left in the knowledge graph. PII-free; clients
       *  render it as a collapsible disclosure under the answer. Absent when
       *  no capture filter ran, at `capture_level=off`, or when the turn was
       *  not written. */
      captureDisclosure?: CaptureDisclosure;
      /** Privacy Shield v4 — real values in `answer` the LLM never saw;
       *  clients MAY highlight their occurrences. */
      maskedValues?: readonly string[];
      /**
       * #1105 — `'privacy-render'` when `answer` was materialized server-side
       * by Privacy-Shield v4 this turn, meaning it can diverge from the
       * concatenated `text_delta` preview; `answer` is then authoritative.
       * `'verifier-blocked'` when the answer verifier withheld the answer in
       * `enforce` mode: `answer` is the notice, and the stream carried exactly
       * one `text_delta` (the notice, without the AI-disclosure block that
       * `answer` may end with) and none of the model's text. Omitted /
       * `'model'` for the ordinary streamed-text case. Additive and optional —
       * a client that ignores it keeps today's behaviour. See `AnswerSource`.
       */
      answerSource?: AnswerSource;
      /**
       * #1097 — `true` when `answer` is not a result: a server-rendered tool
       * error or MCP auth prompt (alongside `answerSource: 'privacy-render'`),
       * or the withheld-answer notice (alongside `answerSource:
       * 'verifier-blocked'`, always). Additive and optional. See
       * `ChatTurnResult.answerIsError`.
       */
      answerIsError?: boolean;
      /**
       * The answer verifier's verdict on this turn, set by the verifier
       * wrapper in `enforce` mode, where `done` is released only after the
       * verdict: the answer and its verdict arrive together. Same summary as
       * the trailing `verifier` event (which still follows, for clients that
       * read it there) and as `ChatTurnResult.verifier`. Absent in `shadow`
       * mode (`done` goes out before the verdict), when the verifier is off,
       * and on turns it releases without a verdict (choice card, MCP input
       * form, slot picker, OAuth consent, a degraded turn's turn-incomplete
       * notice, a bare NO_REPLY).
       */
      verifier?: VerifierResultSummary;
      /** #133 — persisted Turn node external id (`turn:<scope>:<time>`); see
       *  ChatTurnResult.turnId. Lets the UI resolve the turn's plan DAG. */
      turnId?: string;
      /**
       * #1107 — the privacy-receipt store key (`turn_receipts.turn_id`, a UUID)
       * for this turn. Distinct from `turnId` above (the KG turn-node external
       * id): this is the id `GET /api/v1/operator/receipts/:id` resolves, so a
       * caller can hand it to their operator (or use it themselves) to locate
       * the matching receipt row. Present ONLY when a receipt was actually
       * written for the turn — a row exists solely when the privacy shield
       * recorded activity, so a tool-free turn carries no receipt and no id.
       */
      receiptId?: string;
      /**
       * The decision model's verdict for this turn (fast path, before any
       * model call) — absent when no decision model decided it.
       */
      fastPathDecision?: FastPathDecision;
      /**
       * The model this turn actually ran on, resolved once at turn start by
       * the per-turn router (Haiku triage → Sonnet/Opus). Equals the agent's
       * default model when model-routing is off. Lets the UI show which model
       * answered, alongside the live token counts.
       */
      model?: string;
      /**
       * #647 — AI-Act Art. 50 machine-readable provenance marker for the paths
       * whose envelope idaria controls (the public chat API's NDJSON stream).
       * Additive and optional: connectors that render this event without knowing
       * the field ignore it, so the NDJSON framing stays backward-compatible.
       * The channel that owns the envelope stamps it on forward — the base
       * orchestrator does not set it (the in-text disclosure that reaches the
       * wire-format channels is the separate #643/#644 carrier).
       */
      provenance?: EnvelopeProvenance;
      /**
       * #643 (epic #642) — AI-Act Art. 50 AI disclosure for this turn, the
       * streaming sibling of `ChatTurnResult.aiDisclosure`. The non-streaming
       * path carries the marking through `toSemanticAnswer`; the streaming
       * clients (web-ui reads only this event, never `toSemanticAnswer`) would
       * otherwise have no slot for it at all. Rides the existing `done` event
       * rather than adding a stream event type.
       *
       * Additive and optional — a client that renders this event without
       * knowing the field ignores it, so the NDJSON framing stays
       * backward-compatible. Distinct from `provenance` above: that is the
       * machine-readable envelope marker for the paths idaria frames end to end
       * (#647), this is the human-readable line for the recipient. The per-turn
       * RESOLUTION that populates it (channel policy, locale, operator setup
       * fields) landed in the orchestrator in #644: `resolveTurnDisclosure`
       * derives the marker once and `discloseDoneEvent` both folds it into
       * `answer` above and attaches it here, so a streaming client gets the
       * SAME marking the non-streaming `toSemanticAnswer` path produces — that
       * parity is the whole point of resolving once and forwarding on both
       * paths. Omitted only when an operator turned the disclosure `'off'`.
       */
      aiDisclosure?: AiDisclosure;
      /**
       * #2085 — side-channel data (spec 2042 §5.13); see
       * `SemanticAnswer.data`. `answer` above already holds its markdown
       * rendering (after the prose, before the disclosure fold);
       * `textWithoutData` is `answer` without it. Both omitted when the turn
       * delivered no data.
       */
      data?: readonly DataPayload[];
      textWithoutData?: string;
      /**
       * #332 Layer 1 (gap-closure) — curated, tamper-evident projection of
       * `runTrace.agentInvocations`, identical in shape and derivation to
       * `SemanticAnswer.agentsConsulted` (see `deriveAgentsConsulted` in
       * `toSemanticAnswer.ts`). Streaming clients (web-ui) previously had to
       * either re-derive this from the raw `runTrace` or go without; this
       * field gives every channel the SAME harness-built array.
       */
      agentsConsulted?: AgentConsultation[];
      /**
       * #2047 — colleagues' contributions that travel with this answer; the
       * streaming twin of {@link ChatTurnResult.contributions}.
       */
      contributions?: readonly Contribution[];
      /**
       * Phase 3 — the answer-size level this turn was generated under (see
       * {@link ChatTurnResult.answerVerbosity}); the streaming twin so the
       * web chat can offer "Kürzer" / "Mehr Details" too.
       */
      answerVerbosity?: AnswerVerbosityInfo;
      /**
       * #2045 — who this answer is from: the agent the management layer
       * routed the turn to, or `system` for a notice (then
       * {@link systemNotice} is set and `answer` is its text). Stamped by the
       * harness, never by a model (spec 2042 INV-4).
       */
      speaker?: Speaker;
      /** #2045 — present when `speaker` is `system`: the notice `answer` renders. */
      systemNotice?: SystemNotice;
  }
  /**
   * Emitted after `done` by the verifier wrapper (only when enabled). The
   * client can render a badge or simply ignore the event. `summary.status` may
   * be `skipped` / `unavailable` — nothing was checked, so it must not render
   * as a check. In `shadow` mode it arrives after an answer the client already
   * has; in `enforce` mode `done` itself was held until the verdict and
   * carries the same summary (`done.verifier`). Never emitted by the base
   * orchestrator.
   */
   | {
      type: 'verifier';
      summary: VerifierResultSummary;
  }
  /**
   * #133 (E9) — opaque turn annotation a turn-hook emitted, forwarded by the
   * orchestrator without inspecting it (it stays plan-agnostic). `channel`
   * routes it client-side (e.g. the plan-runner emits `channel: 'plan'` with a
   * plan-DAG snapshot at turn start + on every step change, so the UI renders
   * the live plan from the stream instead of polling). Additive; clients that
   * don't recognise a channel ignore the event.
   */
   | {
      type: 'turn_annotation';
      channel: string;
      payload: unknown;
  }
  /**
   * Mid-turn steering — emitted when a user message injected out-of-band via
   * `POST /chat/steer` was folded into the running conversation at an iteration
   * boundary. Lets the UI confirm the steer landed and on which iteration.
   * Additive; clients that don't recognise it ignore it.
   */
   | {
      type: 'steer_applied';
      iteration: number;
      message: string;
  }
  /**
   * #641 — a failed turn, with a handle the user can act on.
   *
   * `message` alone leaves a genuine failure undiagnosable by anyone not
   * reading server logs: no code, no id, nothing to hand to support. The
   * information exists (the orchestrator `console.error`s the technical
   * detail) — it just never reached the person who hit the problem, whose only
   * anchor was a wall-clock timestamp.
   *
   * `correlationId` is the turn id the orchestrator already mints per turn —
   * deliberately NOT a second identifier invented for errors. It is the same
   * value MCP call auditing and the session logger key on, so a support query
   * by this token joins against records that already exist. It also appears in
   * the server-side `console.error` line, so grepping for it is exact.
   *
   * Optional so existing adapters keep compiling; an adapter that does not
   * render it behaves exactly as before.
   */
   | {
      type: 'error';
      message: string;
      correlationId?: string;
      /** #2045 — the agent whose turn failed (the harness, never a model). */
      speaker?: Speaker;
  }
  /**
   * idaria UI canvas surface events (idaria-canvas-protocol/1.0). Additive;
   * channels not declaring the `'canvas'` capability default-ignore these.
   */
   | SurfaceStreamEvent;

  // ──────────────────────────────────────────────────────────────────────
  // chatAgentService.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Service-registry key under which the orchestrator plugin publishes its
   * ChatAgent. Stable contract — channels resolve the agent by this name.
   */
  export const CHAT_AGENT_SERVICE = "chatAgent";

  /**
   * The bundle the orchestrator publishes under {@link CHAT_AGENT_SERVICE}. The
   * SDK only types `agent` (the part channels need to drive turns); the
   * orchestrator's concrete bundle additionally carries kernel-internal handles
   * (raw orchestrator, session logger, chat-session store) that channel plugins
   * should NOT depend on — resolve them yourself if you really need them.
   */
  export interface ChatAgentBundle {
      readonly agent: ChatAgent;
  }

  /**
   * Resolve the orchestrator bundle from a PluginContext, or `undefined` when no
   * orchestrator is installed/active.
   */
  export function getChatAgentBundle(ctx: PluginContext): ChatAgentBundle | undefined;

  /**
   * Resolve the orchestrator's {@link ChatAgent} from a PluginContext.
   *
   * The blessed way for a channel to drive a turn when it wants a folded
   * {@link SemanticAnswer} (`agent.chat(input)`) or a live event stream
   * (`agent.chatStream(input)`) — i.e. richer control than the fire-and-forget
   * {@link CoreApi.handleTurnStream}. Returns `undefined` if the orchestrator
   * plugin is not active; callers SHOULD surface a clear
   * "orchestrator unavailable" message rather than silently dropping the turn.
   *
   * @example
   * const agent = getChatAgent(ctx);
   * if (!agent) throw new Error('orchestrator unavailable');
   * const answer = await agent.chat({ userMessage: turn.text, sessionScope, userId });
   */
  export function getChatAgent(ctx: PluginContext): ChatAgent | undefined;

  // ──────────────────────────────────────────────────────────────────────
  // coInvite.ts
  // ──────────────────────────────────────────────────────────────────────

  export interface CoInviteRequest {
      readonly conversationId: string;
      readonly conversationType?: ConversationType;
      /** The lead's bot, already in the conversation. Same string as `asChannelKey`. */
      readonly leadChannelKey: string;
      /** The member's bot to bring in. Same string as `asChannelKey`. */
      readonly memberChannelKey: string;
      /**
       * The container the lead was added to when it is wider than the
       * conversation (`BotAddedEvent.scopeId`; Teams: the team's group id).
       */
      readonly scopeId?: string;
      /** The person who added the lead, when the channel reported one. */
      readonly addedBy?: ChannelUserRef;
  }

  /**
   * What the kernel asks a channel to take out again: the member's bot and the
   * room. The lead that left is named when the kernel still knows its bot; a
   * lead that was deleted since has none, and the removal must not depend on it.
   */
  export type CoInviteRemovalRequest = Omit<CoInviteRequest, 'leadChannelKey' | 'addedBy'> & {
      readonly leadChannelKey?: string;
  };

  /** What the platform did. Returned, never thrown. */
  export type CoInviteOutcome = 
  /** The member's bot is now in the conversation. */
  {
      readonly status: 'invited';
  }
  /** It was there before the request. */
   | {
      readonly status: 'already_present';
  }
  /**
   * The platform lets only a person add this bot here. `inviteUrl` is a link
   * a person can open to do it, when the platform has one. `detail` is
   * operator-readable and carries no secret.
   */
   | {
      readonly status: 'needs_human';
      readonly detail?: string;
      readonly inviteUrl?: string;
  }
  /** The attempt failed (missing permission, platform error). No secret in `detail`. */
   | {
      readonly status: 'failed';
      readonly detail: string;
  };

  /** What the platform did with a request to take a bot out again. Returned, never thrown. */
  export type CoInviteRemoval = 
  /** The bot is no longer in the room. */
  {
      readonly status: 'removed';
  }
  /** It was not there. */
   | {
      readonly status: 'already_absent';
  }
  /** It is still there (no permission, platform error, only a person can). No secret in `detail`. */
   | {
      readonly status: 'failed';
      readonly detail: string;
      /** The platform could not confirm it right now; asking again shortly may succeed. */
      readonly retryable?: boolean;
  };

  export interface ConversationCoInviteProvider {
      /** The channel type this provider serves (`slack`, `teams`). */
      readonly channelType: string;
      /**
       * Bring the bot `memberChannelKey` into the conversation the bot
       * `leadChannelKey` is in. Idempotent: a bot that is already a member is
       * `already_present`.
       */
      invite(request: CoInviteRequest): Promise<CoInviteOutcome>;
      /**
       * Optional: take the bot `memberChannelKey` out of the room again. The
       * kernel asks only for a bot its own `invite` brought in, when the lead
       * left. `leadChannelKey` is the lead that left, when its bot is still
       * known. Absent = the channel cannot; the bot stays and the operator reads
       * that.
       */
      remove?(request: CoInviteRemovalRequest): Promise<CoInviteRemoval>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // conversationMessage.ts
  // ──────────────────────────────────────────────────────────────────────

  export interface ConversationMessageEvent {
      /** The emitting channel plugin's catalog id. */
      channelId: string;
      /** The `channel_bindings.channel_type` selector (e.g. 'teams'). */
      channelType: string;
      conversationId: string;
      conversationType?: ConversationType;
      /** The bot identity that received the event (Teams: `28:<appId>`). The
       *  kernel stores the event only for a subscription of that identity. */
      receivedByChannelKey: string;
      /** Platform message id; for 'reaction' / 'card_answer' the message
       *  reacted to / the card answered. */
      messageId: string;
      /** 0 for the original; the adapter increments it per platform edit. */
      revision: number;
      kind: ConversationMessageKind;
      /** The platform-verified sender. Never derived from message text. */
      author: ChannelUserRef;
      tenantId?: string;
      /** Plain text, mentions resolved, markup stripped. Absent for 'deleted'. */
      text?: string;
      replyToMessageId?: string;
      quoted?: boolean;
      forwarded?: boolean;
      reaction?: {
          name: string;
          removed: boolean;
      };
      /** `answererVerified: false` when the platform did not state who clicked
       *  (no verified user id on the activity). */
      /** For a question card (#2089) additionally `answers` (one typed value per
       *  answered question) and the `proposalId` / `proposalVersion` the card
       *  carried. The author is the platform's statement of who clicked, never
       *  anything from the card's data. */
      cardAnswer?: MessageCardAnswer;
      /** ISO 8601 timestamp of the platform event. */
      occurredAt: string;
      /** #2089 — the message addresses the receiving bot (a mention of it). An
       *  identity that only gets ADDRESSED messages of a conversation
       *  (`conversationDelivery` answers `addressed`) is handed the message only
       *  when this is `true`, or when it replies to one of the bot's messages or
       *  answers one of its cards. */
      addressedToBot?: boolean;
      /** #2089 — required for kind 'transcript_segment': the session and media
       *  source. `messageId` is the stable segment id, `text` the transcribed
       *  text; for a shared source `author` names the media source (kind
       *  `custom`, id `media:<source>`), never a person. */
      transcript?: MessageTranscriptSegment;
      /** The original platform event, opaque to the kernel and not stored. */
      rawEvent?: unknown;
  }

  // ──────────────────────────────────────────────────────────────────────
  // conversationRoster.ts
  // ──────────────────────────────────────────────────────────────────────

  export type ConversationType = 'direct' | 'group';

  /** One member of a conversation, as the channel knows it. Field names align
   *  with the orchestrator's ChatParticipant deliberately WITHOUT importing it —
   *  the SDK must not depend on the orchestrator package. */
  export interface ConversationParticipant {
      userRef: ChannelUserRef;
      /** True for bot/agent identities (including the agent's own). */
      isBot?: boolean;
      /** Channel-native stable id where it differs from userRef.id (e.g. AAD oid). */
      externalId?: string | null;
      /** e.g. the Entra userPrincipalName, when the channel can resolve it. */
      userPrincipalName?: string | null;
  }

  /**
   * A conversation's current membership. Same "absence is a type" discipline as
   * roleHolderSource.ts: an empty `participants` with `partial: false` is a real
   * answer ("nobody but you"), while `partial: true` means the source could not
   * read the full roster — nothing may be concluded from an id's absence then.
   */
  export interface ConversationRoster {
      conversationType: ConversationType;
      participants: readonly ConversationParticipant[];
      /** The agent's own identity in this conversation, when the channel knows it. */
      self?: ConversationParticipant;
      /** True unless the roster is complete. Kept for readers that predate
       *  {@link status}; a provider that sets `status` keeps the two consistent. */
      partial: boolean;
      /**
       * How much the channel could read (#2091, additive):
       *  - `complete`: every member is listed;
       *  - `partial`: some members are listed, absence of an id proves nothing;
       *  - `unknown`: the channel could not read the membership at all.
       * Absent = a provider that predates the field: read {@link partial}.
       */
      status?: ConversationRosterStatus;
      /** When the platform answered, ISO 8601 in UTC. A cached answer keeps the
       *  time of the original read. */
      readAt?: string;
      /** Why the roster is `partial` or `unknown`, for an operator to read. */
      statusDetail?: string;
  }

  export type ConversationRosterStatus = 'complete' | 'partial' | 'unknown';

  /** Options of a roster request (additive; every field optional). */
  export interface ConversationRosterRequest {
      /**
       * WHICH of the channel's identities asks, the same string as
       * `asChannelKey` on sends (Teams: `28:<appId>`). Absent = the adapter's
       * default identity.
       */
      readonly asChannelKey?: string;
      /** `true` (#2091): bypass the provider's cache and ask the platform now. */
      readonly fresh?: boolean;
  }

  /**
   * Optional per-channel roster capability. A channel plugin registers one via
   * `core.registerRosterProvider?.(channelId, provider)` (feature-detect — older
   * kernels do not define the method). `getRoster` returns undefined for a
   * conversation the channel cannot resolve; it must not throw for that case.
   */
  export interface ConversationRosterProvider {
      /** The `channel_bindings.channel_type` this provider serves (e.g. 'teams'). */
      channelType: string;
      /**
       * `opts.asChannelKey` (#2043, additive): WHICH of the channel's identities
       * asks, the same string as `asChannelKey` on sends (Teams: `28:<appId>`).
       * A roster is what that bot can see, so a channel with several bots must
       * read it through that bot's own conversation reference and credentials,
       * and answer `undefined` when that bot is not in the conversation, never
       * another bot's view. Absent = the adapter's default identity, as before.
       *
       * `opts.fresh` (#2091, additive): `true` bypasses the provider's cache.
       *
       * `undefined` keeps meaning "this channel cannot resolve the conversation";
       * the kernel treats it as an unknown roster.
       */
      getRoster(conversationId: string, opts?: ConversationRosterRequest): Promise<ConversationRoster | undefined>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // conversationSend.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Who the message is posted AS.
   *
   * A channel where several provisioned bots share one conversation has no
   * single "the bot": posting through whichever identity is handy makes one bot
   * say another's words under its own name and avatar, which nobody in the chat
   * can tell apart from the real thing. `asChannelKey` names the identity the
   * message MUST appear under — for Teams the bot key `28:<appId>`, the same
   * string inbound routing matches on.
   *
   * A provider that does not implement it ignores the option and keeps its
   * previous behaviour; a caller that needs the guarantee must therefore check
   * the outcome, not the absence of an error. A provider that DOES implement it
   * must return `unreachable` rather than silently substituting another
   * identity — a wrong sender is worse than no message.
   */
  export interface ConversationSendOptions {
      /** Identity key the message must be sent as (Teams: `28:<appId>`). */
      asChannelKey?: string;
  }

  export interface ConversationSendProvider {
      /** The `channel_bindings.channel_type` this provider serves (e.g. 'teams'). */
      channelType: string;
      /** Declared capabilities (#2043). Without `asChannelKey: true` the kernel
       *  sends nothing as an agent's own identity through this provider. */
      supports?: SendProviderCapabilities;
      sendToConversation(conversationId: string, message: TargetedMessage, opts?: ConversationSendOptions): Promise<TargetedDeliveryOutcome>;
      /**
       * Show that this sender is composing — the chat client's "…" animation.
       *
       * Optional, and best-effort by contract: an activity indicator that fails is
       * never worth surfacing, let alone worth failing the work it was announcing.
       * A relayed conversation can leave twenty seconds of silence between turns
       * while an agent thinks, and to everyone watching that is indistinguishable
       * from nothing happening.
       *
       * Most clients dim the indicator after a few seconds, so a caller waiting
       * longer than that calls this repeatedly rather than once.
       */
      sendTyping?(conversationId: string, opts?: ConversationSendOptions): Promise<void>;
      /**
       * Update a posted question card (#2089); declared through
       * `supports.card.update`. `cardMessageId` is what the send returned as
       * `delivered.cardMessageId`. The update goes out as `opts.asChannelKey`,
       * the identity that posted the card: a provider updates only a message
       * that identity posted and answers `unreachable` otherwise, never through
       * another identity. Unreachability (message deleted, too old) is returned,
       * not thrown.
       */
      updateCard?(conversationId: string, cardMessageId: string, update: CardUpdate, opts: {
          asChannelKey: string;
      }): Promise<CardUpdateOutcome>;
      /**
       * Set a reaction on a message of the conversation as `opts.asChannelKey`
       * (spec 2043 §5.14); declared through `supports.reactions`. `messageId` is
       * the platform id of the message as its inbound event stated it. The
       * provider maps the {@link ConversationReaction} to its platform's form
       * (a thumbs-up). It reacts as exactly that identity or answers
       * `unreachable`, never through another one; a failure (message deleted,
       * not allowed, rate limit) is returned, not thrown.
       */
      react?(conversationId: string, messageId: string, reaction: ConversationReaction, opts: {
          asChannelKey: string;
      }): Promise<ConversationReactionOutcome>;
  }

  /** What a provider answers to {@link ConversationSendProvider.react}. */
  export type ConversationReactionOutcome = {
      outcome: 'reacted';
  } | {
      outcome: 'unreachable';
      code: string;
      message: string;
  };

  // ──────────────────────────────────────────────────────────────────────
  // coreApi.ts
  // ──────────────────────────────────────────────────────────────────────

  export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

  export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

  /**
   * Authenticated session identity handed to a {@link ChannelSocketHandler}.
   * The core verifies the session cookie at upgrade time — BEFORE the WebSocket
   * handshake completes — so a handler only ever sees an authenticated peer.
   * Mirrors the kernel's session claims without coupling the SDK to its JWT
   * types. Claims only: the session token itself never reaches a handler.
   */
  export interface ChannelSessionClaims {
      /** Stable per-user id within the issuing provider (the session `sub`). */
      subject: string;
      email: string;
      displayName: string;
      /** Provider the session was minted by ('local' | 'entra' | plugin id). */
      provider: string;
      /** idaria-Identity cluster root in the knowledge graph, when resolved. */
      idariaUserId?: string;
      /**
       * When the session that opened this socket expires, Unix epoch seconds. The
       * kernel closes the socket with 4401 at that moment; a handler never has to
       * enforce it and may only use it as a hint (e.g. to tell its client when the
       * socket will end). Optional only for hosts and tests that build claims by
       * hand — the kernel always sets it.
       */
      expiresAt?: number;
  }

  /**
   * A transport-agnostic WebSocket the core hands to a channel's
   * {@link ChannelSocketHandler}. Deliberately narrow — text frames only (canvas
   * protocol frames are JSON strings); no binary or backpressure API in v1. The
   * kernel owns the concrete `ws` implementation behind it.
   */
  export interface ChannelSocket {
      /** Send one text frame. */
      send(data: string): void;
      /**
       * Subscribe to inbound text frames. The kernel delivers a frame only once it
       * has confirmed, shortly before, that the session still stands: when its
       * last check is older than a few seconds (`WS_SESSION_FRAME_RECHECK_MS`,
       * 5 s by default) the frame waits for a new one, and frames keep their
       * order. A revoked session closes the socket instead; a frame that arrives
       * while the session cannot be checked goes to `onRefusedMessage`.
       */
      onMessage(cb: (data: string) => void): void;
      /**
       * Subscribe to inbound frames the kernel withheld from `onMessage` because
       * it could not check the session at that moment (the account lookup failed
       * or timed out). The socket stays open, and the next frame is checked
       * again. Such a frame is not authorised: a handler may tell its client the
       * request did not run, so it can retry, or stop work this socket already
       * started, but must never start, read or change anything because of it.
       * Optional: without a subscriber a withheld frame is dropped.
       */
      onRefusedMessage?(cb: (data: string) => void): void;
      /**
       * Subscribe to socket close. Also fires the moment the kernel ends the
       * socket's session (expiry, revocation, channel deactivation), before the
       * peer has acknowledged the close.
       */
      onClose(cb: () => void): void;
      /** Close the socket (optional close code + reason). */
      close(code?: number, reason?: string): void;
      /**
       * The upgrade request that opened this socket (read-only). The session
       * cookie is removed from `headers.cookie`: handlers get the verified
       * claims, never the token.
       */
      readonly request: {
          url: string;
          headers: Record<string, string | string[] | undefined>;
      };
  }

  /**
   * Handler a channel registers for a WebSocket path. Invoked once per accepted
   * connection, AFTER the core has authenticated the upgrade — `session` is the
   * verified identity.
   */
  export type ChannelSocketHandler = (socket: ChannelSocket, session: ChannelSessionClaims) => void;

  /**
   * What channels call on the core. The core hands an instance of this to each
   * `ChannelPlugin.activate(ctx, core)`. Channels use it to drive orchestrator
   * turns, register routes (scoped to the channel so they can be deactivated
   * together), and resolve channel-native user refs to platform identities.
   */
  export interface CoreApi {
      /**
       * Drive an orchestrator turn with the user's message. Returns a stream of
       * events the channel adapter translates to native format.
       *
       * Backed by the currently-active orchestrator (the `chatAgent` service). For
       * a folded {@link SemanticAnswer} (one `await`, no event loop) or richer
       * control, resolve the agent directly via `getChatAgent(ctx)` instead.
       */
      handleTurnStream(turn: IncomingTurn): AsyncIterable<ChatStreamEvent>;
      /**
       * Register an HTTP route owned by a specific channel. The core will
       * un-mount it (return 503) when the channel is deactivated, without
       * restarting the Express app.
       */
      registerRoute(channelId: string, method: HttpMethod, path: string, handler: RequestHandler): void;
      /**
       * Register a complete Express Router under a prefix. Useful for channels
       * that ship multiple endpoints (webhook, callback, file-proxy, …). Same
       * active-flag semantics: deactivating the channel makes all routes under
       * this prefix return 503 until re-activated.
       */
      registerRouter(channelId: string, prefix: string, router: Router): void;
      /**
       * Resolve a channel-native user reference to a platform identity. v1 is
       * a passthrough (one PlatformIdentity per ChannelUserRef; no cross-channel
       * merging yet). Slice 2.5 introduces the mapping table.
       */
      resolveIdentity(ref: ChannelUserRef): Promise<PlatformIdentity>;
      /** Channel-scoped logger. Always prefixed with the channel id in output. */
      log(level: LogLevel, message: string, context?: Record<string, unknown>): void;
      /**
       * Register a WebSocket endpoint owned by a channel. The core authenticates
       * the upgrade (session cookie) and rejects unauthenticated peers BEFORE the
       * handshake completes — the handler only ever receives an authenticated
       * socket plus its verified {@link ChannelSessionClaims}. Same active-flag
       * lifecycle as {@link registerRoute}: deactivating the channel rejects new
       * upgrades and closes its live sockets.
       *
       * Inbound frames are capped by the kernel (32 MiB for channel sockets): a
       * frame above the cap closes the socket with code 1009 (message too big).
       * Channel sockets always use session-cookie auth — custom authenticators
       * are a kernel-only capability.
       *
       * The socket lives no longer than the session that opened it. The kernel
       * closes it with **4401** at the session's `exp` (`session.expiresAt`) and
       * with **4403** once the session is revoked (sign-out, password reset,
       * disable, delete) or the identity is no longer authorised — on this
       * replica at once; on any other before the socket's next frame reaches the
       * handler (every frame rides on a session check at most a few seconds
       * old), and within a minute for a socket that sends nothing. From that
       * moment no further frame reaches the handler and `onClose` fires. While
       * the session cannot be checked at all, frames are withheld
       * (`onRefusedMessage`) and the socket stays open. A renewal extends the
       * cookie, not an open socket: the client reconnects with its current
       * cookie. Handlers must not cache authorisation beyond the socket's life,
       * and must not re-implement this check.
       *
       * Optional: present only when the kernel wired a WebSocket registry into
       * `createCoreApi`. Channels MUST feature-detect
       * (`typeof core.registerWebSocket === 'function'`) before using it.
       */
      registerWebSocket?(channelId: string, path: string, handler: ChannelSocketHandler): void;
      /**
       * #1993 / ADR-0222 — read the bytes of an outgoing attachment
       * (`OutgoingAttachment.url`, `OutgoingFileAttachment.url`) in-process, for a
       * platform that cannot fetch the URL itself (a `localhost` base URL, a
       * private network) or that wants an upload anyway. Works for attachments
       * served under an operator-granted public path of this kernel (diagrams,
       * generated documents); anything else is `not_kernel_attachment` and the
       * channel falls back to the URL. Never throws.
       *
       * Optional — feature-detect (`typeof core.readAttachment === 'function'`).
       * A channel that still fails to deliver shows the user a visible "file
       * could not be delivered" note instead of only logging.
       */
      readAttachment?(url: string): Promise<AttachmentReadResult>;
      /**
       * Register the channel's participant-roster capability (#330 B1). Optional:
       * present only when the kernel wired a roster registry into `createCoreApi`.
       * Channels MUST feature-detect
       * (`typeof core.registerRosterProvider === 'function'`) before using it.
       * Same active-flag lifecycle as routes: the kernel drops the provider when
       * the channel deactivates.
       */
      registerRosterProvider?(channelId: string, provider: ConversationRosterProvider): void;
      /**
       * Register the channel's people-directory capability (Conductor human-step
       * principal resolution: "Eskalation an Teresita Biel" → her routing key).
       * Optional — same feature-detect
       * (`typeof core.registerPeopleDirectoryProvider === 'function'`) and
       * deactivate lifecycle as {@link registerRosterProvider}. One provider per
       * channel type; the first registrant owns it.
       */
      registerPeopleDirectoryProvider?(channelId: string, provider: PeopleDirectoryProvider): void;
      /**
       * ADR-0300 — contribute the people directory of one tenant (Teams: Graph
       * `/users/delta`). The kernel stores the people, runs the sync and
       * deprovisions leavers; the plugin only reads. Optional — feature-detect
       * (`typeof core.registerDirectorySource === 'function'`). One source per
       * `(source, tenantId)`; the first registrant owns it, a foreign registration
       * throws, deactivation drops the plugin's sources.
       */
      registerDirectorySource?(channelId: string, source: DirectorySource): void;
      /**
       * Register the channel's targeted-send (DM one participant) capability
       * (#330 B3). Optional — same feature-detect + deactivate lifecycle as
       * {@link registerRosterProvider}. Principal→user resolution (incl. role
       * fan-out) happens in the kernel; the provider only ever delivers to one
       * already-resolved user.
       */
      registerTargetedSendProvider?(channelId: string, provider: TargetedSendProvider): void;
      /**
       * Emit a conversation-membership event (#330 B2): the agent was invited,
       * members joined/left. Optional — feature-detect. Fire-and-forget from the
       * adapter's perspective; the kernel fans it out to subscribers (e.g. a
       * Facilitator waiting for its `bot_added` handshake trigger).
       */
      emitConversationEvent?(event: ConversationMembershipEvent): void;
      /**
       * Register the channel's conversation-addressed proactive-send capability
       * (#330 C3b — group nudges). Optional — same feature-detect + deactivate
       * lifecycle as {@link registerTargetedSendProvider}.
       */
      registerConversationSendProvider?(channelId: string, provider: ConversationSendProvider): void;
      /**
       * Register the channel's per-agent bots (spec 2042 §5.3): the plugin can run
       * one bot per agent next to its default bot. Optional — same feature-detect
       * + deactivate lifecycle as {@link registerRosterProvider}; one provider per
       * channel type, the first registrant owns it. See {@link AgentIdentityProvider}.
       */
      registerAgentIdentityProvider?(channelId: string, provider: AgentIdentityProvider): void;
      /**
       * Name the channel's own default bot when the plugin registers no
       * {@link AgentIdentityProvider} (Teams). Optional — same feature-detect +
       * deactivate lifecycle as {@link registerRosterProvider}; one provider per
       * channel type. See {@link DefaultChannelKeyProvider}.
       */
      registerDefaultChannelKeyProvider?(channelId: string, provider: DefaultChannelKeyProvider): void;
      /**
       * ADR-0386 — the channel can bring an agent's bot into a conversation
       * another of its bots is in (co-invitation of a team). Optional — same
       * feature-detect + deactivate lifecycle as {@link registerRosterProvider};
       * one provider per channel type. See {@link ConversationCoInviteProvider}.
       */
      registerCoInviteProvider?(channelId: string, provider: ConversationCoInviteProvider): void;
      /**
       * Emit an inbound conversation message (#2043): every human message, edit,
       * deletion, reaction and card answer in a conversation an agent moderates.
       * Optional — feature-detect. Fire-and-forget; the kernel stores the event
       * only when the receiving identity holds a subscription for the
       * conversation and drops it otherwise, so an adapter may emit without
       * asking first.
       */
      emitConversationMessage?(event: ConversationMessageEvent): void;
      /**
       * #2086 — `emitConversationMessage` for an adapter that must know what
       * became of the message. `answeredCard` is `true` when the kernel took it as
       * the typed answer to an open question (a card or poll it posted as plain
       * text) and stored it as a `card_answer`: the adapter then starts NO turn
       * for the message, or the agent would also answer "2". Resolves when the
       * kernel has decided; never rejects. Optional — feature-detect; absent, use
       * `emitConversationMessage` and start the turn as before.
       */
      reportConversationMessage?(event: ConversationMessageEvent): Promise<{
          answeredCard: boolean;
      }>;
      /**
       * Does the identity `channelKey` receive EVERY message of this conversation
       * (#2043)? Synchronous and kernel-cached, because the adapter asks it on
       * the hot path to decide whether its mention gate applies. `false` for
       * anything not positively subscribed. Optional — feature-detect; absent
       * means the mention gate always applies.
       */
      isAllMessagesSubscribed?(channelType: string, conversationId: string, channelKey: string): boolean;
      /**
       * #2089 — what the identity `channelKey` is handed of this conversation:
       * `all` (every human message, the mention gate is lifted), `addressed`
       * (emit a message that mentions the bot, replies to one of its messages or
       * answers one of its cards, with `addressedToBot` set for a mention; the
       * ordinary mention turn still runs) or `none`. Synchronous and
       * kernel-cached like `isAllMessagesSubscribed`, which stays `true` exactly
       * for `all`. Optional — feature-detect.
       */
      conversationDelivery?(channelType: string, conversationId: string, channelKey: string): 'all' | 'addressed' | 'none';
      /**
       * Register the channel's readiness check (#2043): installed, may read all
       * messages, can post. Optional — same feature-detect + deactivate lifecycle
       * as {@link registerRosterProvider}.
       */
      registerReadinessProvider?(channelId: string, provider: ChannelReadinessProvider): void;
      /**
       * Register a meeting source (#2077): what a session offers as inputs and
       * outputs. Optional — same lifecycle as {@link registerRosterProvider}.
       */
      registerMeetingSourceProvider?(channelId: string, provider: MeetingSourceProvider): void;
      /**
       * Report that a session's capabilities changed (audio joined, cards became
       * available). Optional — feature-detect. Fire-and-forget.
       */
      emitSessionCapabilities?(snapshot: SessionCapabilitySnapshot): void;
      /**
       * Report a meeting lifecycle event: started, ended, a participant joined or
       * left (#2043). Optional — feature-detect. Fire-and-forget; emit every
       * event, the kernel drops what no subscribed engine listens for.
       */
      emitSessionEvent?(event: SessionEvent): void;
      /**
       * ADR-0225 — link a channel account to an idaria account through the
       * kernel (channel-sdk 0.3.19). Optional — feature-detect; without it a
       * channel must not claim a link ("allowed to chat", never "connected as").
       */
      channelIdentityLinks?: ChannelIdentityLinks;
  }

  // ──────────────────────────────────────────────────────────────────────
  // directorySource.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * ADR-0300 — a tenant's directory of people, contributed by a channel plugin.
   *
   * The kernel keeps a directory of the people of an Entra tenant (not
   * accounts: they have no login and no role). It holds no Microsoft Graph
   * credentials; the Teams plugin, which already owns the app registration and
   * its `User.Read.All` grant, reads the directory for it. The kernel stores
   * the people, runs the sync, and deprovisions leavers.
   *
   * A plugin registers one source per tenant with
   * `core.registerDirectorySource?(channelId, source)` (feature-detect; older
   * kernels lack the method). The first plugin to register a tenant owns it.
   */
  /** Directory kinds the kernel knows. */
  export type DirectorySourceKind = 'entra';

  /** One change the source reports for a person. */
  export interface DirectoryPersonChange {
      /** Stable id at the source. Entra: the AAD object id. */
      readonly externalId: string;
      /** The person left the directory (Graph delta `@removed`). Other fields may be absent. */
      readonly removed?: boolean;
      readonly displayName?: string;
      readonly upn?: string;
      readonly mail?: string;
      /** `false` deprovisions the person; absent keeps the stored value. */
      readonly accountEnabled?: boolean;
  }

  /** One page of a directory read. */
  export interface DirectoryDeltaPage {
      readonly changes: readonly DirectoryPersonChange[];
      /** More pages follow; pass this back as `cursor`. */
      readonly nextCursor?: string;
      /**
       * Last page: the cursor for the next incremental read (Graph `@odata.deltaLink`).
       * Exactly one of `nextCursor` / `deltaCursor` is set on a well-formed page.
       */
      readonly deltaCursor?: string;
  }

  /**
   * The answer to one `delta` call. `resync` means the stored cursor is no
   * longer valid (Graph 410 / `syncStateNotFound`): the kernel starts a full read.
   */
  export type DirectoryDeltaResult = {
      readonly outcome: 'page';
      readonly page: DirectoryDeltaPage;
  } | {
      readonly outcome: 'resync';
  } | {
      readonly outcome: 'unavailable';
      /** Operator-readable; goes to the sync state and logs, never an HTTP body to a non-operator. */
      readonly message: string;
  };

  export interface DirectorySource {
      readonly source: DirectorySourceKind;
      /** The tenant this source reads (Entra tenant id, a GUID). */
      readonly tenantId: string;
      /**
       * Read one page. `cursor` absent = start a full read; otherwise a
       * `nextCursor` or `deltaCursor` this source handed out. Should resolve
       * `unavailable` rather than throw; the kernel defends against throwing.
       */
      delta(cursor?: string): Promise<DirectoryDeltaResult>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // disclosureFrequency.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * How often the VISIBLE AI-disclosure markers appear (#2087, spec 2042 §5.14,
   * OD-5). The structured `SemanticAnswer.aiDisclosure` field and the machine
   * readable markings stay on every answer whatever the setting; only the
   * visible markers (the text line folded into `text`, channel chips such as
   * the Teams card chip) follow it.
   *
   * - `channel_default` (the default until OD-5 is settled): today's behaviour,
   *   the text line on the first answer of a conversation scope, channel chips
   *   on every answer.
   * - `per_answer`: every visible marker on every answer.
   * - `per_conversation`: the first answer of an agent in a conversation, again
   *   when a different agent speaks, and after a pause.
   *
   * Fail-safe direction as everywhere in the disclosure code: any doubt (no
   * scope, no store, a throwing store) shows the marker.
   */
  export const AI_DISCLOSURE_FREQUENCIES: readonly ["channel_default", "per_answer", "per_conversation"];

  export type AiDisclosureFrequency = (typeof AI_DISCLOSURE_FREQUENCIES)[number];

  /** Which visible markers are due on this answer. */
  export interface DisclosureMarkers {
      /** The disclosure line is folded into the answer text. */
      readonly textLine: boolean;
      /** Channel chips / native AI labels are rendered for this answer. */
      readonly chip: boolean;
  }

  /** What `per_conversation` remembers about the last answer of a scope. */
  export interface DisclosureMarkerState {
      readonly agentId: string | undefined;
      /** Epoch ms of the last answer in the scope. */
      readonly at: number;
  }

  export interface DisclosureMarkerStore {
      getMarker(scope: string): DisclosureMarkerState | undefined;
      setMarker(scope: string, state: DisclosureMarkerState): void;
  }

  // ──────────────────────────────────────────────────────────────────────
  // incoming.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Inbound message shape. Populated by the channel adapter from the native
   * event (Bot-Framework Activity / Slack event / Telegram update / …) and
   * passed into the core via `CoreApi.handleTurnStream`.
   */
  export interface IncomingTurn {
      /** e.g. `"de.byte5.channel.teams"` */
      channelId: string;
      /** channel-specific thread/chat id */
      conversationId: string;
      /**
       * Routing selector — the `channel_bindings.channel_type` this turn belongs
       * to (e.g. `"teams"`, `"telegram"`). Additive (US7 per-binding routing): a
       * channel adapter MAY set it so the core routes the turn to the bound
       * Agent's scoped orchestrator. When absent, the core derives it from
       * `channelId` (manifest `channel.channel_type`, else the last dotted segment
       * of the id). Classic adapters that never set it keep dispatching to the
       * shared `chatAgent`.
       */
      channelType?: string;
      /**
       * Routing selector — the `channel_bindings.channel_key` for this turn. The
       * opaque per-binding key the operator bound to an Agent (Teams conversation
       * id, Telegram chat id / `@bot_username`, …). Additive: when absent the core
       * falls back to `conversationId`. Paired with {@link channelType} to look up
       * the bound Agent via the platform `channelResolver`.
       */
      channelKey?: string;
      /** channel-native user ref */
      userRef: ChannelUserRef;
      /**
       * Whether this turn arrived in a group conversation or a 1:1 (#330 B1).
       * Additive: classic adapters never set it; absent = unknown, and consumers
       * treat unknown as 'direct' — no group semantics without a positive
       * statement (see `isGroupConversation`).
       */
      conversationType?: 'direct' | 'group';
      /** user's message as plain text (mentions resolved, markup stripped) */
      text: string;
      attachments?: IncomingAttachment[];
      /** Channel-specific metadata (locale, auth hints, etc.) — opaque to core. */
      metadata?: Record<string, unknown>;
      /** The original platform event, for adapters that need it on the way back. */
      rawEvent?: unknown;
      /**
       * Per-deployment tenant id. Additive (idaria UI). Classic channels leave it
       * unset; the canvas channel populates it, and the core defaults it to
       * `"default"` at the call site, not here.
       */
      tenantId?: string;
      /**
       * Canvas target for this turn (idaria UI). Absent (or a
       * `{ kind: 'canvas', canvasSessionId }` target) means a canvas-level prompt;
       * any other `kind` scopes the turn to that target's subtree (container-scoped
       * prompt / beam granularity). Classic channels never set it.
       */
      target?: TargetRef;
      /**
       * Per-container client view-state snapshot (sort / filter / group / selection
       * / …) carried for referential continuity (idaria UI). Tier 2 reads it,
       * never writes it. Classic channels never set it.
       */
      viewState?: CanvasViewState;
      /**
       * `true` when the `viewState` blob (or a container's `selection`) was
       * truncated to stay within the payload budget (idaria UI). Tier 2's skill
       * requires explicit confirmation before mutating across a truncated
       * selection. Classic channels never set it.
       */
      viewStateTruncated?: boolean;
  }

  /**
   * A container's current selection in `viewState`. Normally the full set of
   * selected {@link TargetRef}s; when the selection exceeds the per-container cap
   * it is shipped as a clearly-marked truncated sample so Tier 2 can decide
   * whether to fetch the full set via a Tier-3 lookup.
   */
  export type CanvasSelection = TargetRef[] | {
      kind: 'truncated';
      includedCount: number;
      totalCount: number;
      /** first `includedCount` ids by viewState ordering */
      sample: TargetRef[];
  };

  /**
   * Per-container view-state the idaria UI client ships alongside a turn so the
   * agent can resolve references ("of them", "this row") against stable ids. Keyed
   * by `containerId`. Selection lives here (each entry is a {@link TargetRef}), not
   * in the agent-owned tree.
   */
  export type CanvasViewState = Record<string, {
      sort?: {
          columnKey: string;
          direction: 'asc' | 'desc';
      };
      filter?: {
          predicate: string;
      };
      group?: {
          columnKey: string;
      };
      hiddenColumns?: string[];
      page?: {
          index: number;
          size: number;
      };
      selection?: CanvasSelection;
      /** tree nodes / accordion-open rows, by stable item key */
      expanded?: string[];
      /** optional; only when referentially meaningful */
      scrollTop?: number;
  }>;

  export interface ChannelUserRef {
      /** Namespace identifying the channel-user space. */
      kind: ChannelUserKind;
      /** Channel-native user id (opaque to core). */
      id: string;
      displayName?: string;
      email?: string;
  }

  /**
   * Closed set of known channel-user namespaces. New channels must extend this
   * union (typed, so a typo at the channel plugin fails compilation).
   */
  export type ChannelUserKind = 'teams-aad' | 'slack-user' | 'discord-user' | 'whatsapp-phone' | 'telegram-chat' | 'custom';

  export interface IncomingAttachment {
      kind: 'image' | 'file' | 'audio' | 'video';
      url: string;
      mediaType: string;
      name?: string;
      sizeBytes?: number;
      /**
       * Optional pre-fetched bytes, base64-encoded. Channel adapters that
       * own a token-protected file URL (Telegram's bot-API getFile path,
       * for example) populate this so the kernel orchestrator never has to
       * see the channel-specific token. When present, the orchestrator
       * uses this directly for vision-API calls; when absent, the
       * orchestrator fetches `url` instead.
       *
       * Stability: additive in S+7.7. Channels that don't pre-fetch (e.g.
       * Teams via Graph) leave this undefined.
       */
      bytesBase64?: string;
  }

  /**
   * Platform-side identity resolved from a channel-user ref. v1 wraps the
   * ChannelUserRef without merging across channels. Once the PlatformIdentity
   * registry (Slice 2.5) lands, `platformId` can bridge multiple channels.
   */
  export interface PlatformIdentity {
      /** v1: `${channel-kind}:${id}` */
      platformId: string;
      channelUserRef: ChannelUserRef;
      displayName?: string;
      email?: string;
  }

  // ──────────────────────────────────────────────────────────────────────
  // inMemoryConversationHistory.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * In-memory implementation of the channel-agnostic ConversationHistoryStore.
   *
   * Phase 5B: lifted from `middleware/src/services/conversationHistory.ts`
   * so dynamic-imported channel plugins can construct their own per-channel
   * instance without depending on a kernel singleton. Two safety caps keep
   * memory bounded:
   *   - maxTurnsPerScope: tail only, oldest turns dropped.
   *   - scopeTtlMs: an idle scope is pruned whole on the next access.
   *
   * Channels that consume the topic-detector also use the four `pending`
   * methods (markPending / getPending / clearPending / resetTurns). Channels
   * that don't (Telegram today) can ignore them — they are no-ops on
   * unknown scopes.
   *
   * Not concurrency-safe across processes; single-instance per channel.
   * Two concurrent turns in the same scope would race the append; the
   * orchestrator serialises turns per chat so that race never arises in
   * practice.
   */

  /**
   * Record of a user message that triggered the topic-detector's "ask" branch.
   * While `pending` is set on a scope, the bot is waiting for the user to pick
   * "continue" or "reset" via the channel-native button payload; a fresh user
   * message in between resolves it implicitly.
   */
  export interface PendingTopicDecision {
      /** The user's original message that triggered the clarification. */
      userMessage: string;
      /** Unix millis of when we asked. */
      askedAt: number;
      /**
       * #2304 — the uploads the adapter stored with that message (ADR-0178). The
       * turn the decision click starts passes them on as its
       * `ChatTurnInput.storedAttachments`, so the kernel binds and ingests them
       * then. Kept here, server-side — never taken from the card payload, which
       * the client controls.
       */
      storedAttachments?: readonly StoredTurnAttachment[];
  }

  export interface InMemoryConversationHistoryStoreOptions {
      /** Max turns kept per scope. Oldest dropped first. Defaults to 10. */
      maxTurnsPerScope?: number;
      /** Idle expiry per scope. Defaults to 2 hours. */
      scopeTtlMs?: number;
      /** Cap on number of distinct scopes. Oldest evicted if exceeded. */
      maxScopes?: number;
  }

  /**
   * In the real package `inMemoryConversationHistory.ts` has its own, module-
   * local `ConversationTurn` (`at: number`), which differs from the exported
   * `ConversationTurn` in `stores.ts` (`timestampMs?: number`). A single ambient
   * module has one scope, so the local one lives in this non-exported namespace
   * together with the class that uses it; the class is re-exported below with
   * its real signature.
   */
  namespace InMemoryConversationHistoryTypes {
      /** A single round-trip: user message + assistant answer. */
      interface ConversationTurn {
          userMessage: string;
          assistantAnswer: string;
          /** Unix millis of the user message. */
          at: number;
      }

    export class InMemoryConversationHistoryStore {
        private readonly maxTurns;
        private readonly ttlMs;
        private readonly maxScopes;
        private readonly buckets;
        private accessSeq;
        constructor(opts?: InMemoryConversationHistoryStoreOptions);
        get(scope: string): ConversationTurn[];
        append(scope: string, turn: ConversationTurn): void;
        resetTurns(scope: string): void;
        markPending(scope: string, pending: PendingTopicDecision): void;
        getPending(scope: string): PendingTopicDecision | undefined;
        clearPending(scope: string): void;
        size(): number;
        clear(): void;
    }
  }
  export import InMemoryConversationHistoryStore = InMemoryConversationHistoryTypes.InMemoryConversationHistoryStore;

  // ──────────────────────────────────────────────────────────────────────
  // membershipEvent.ts
  // ──────────────────────────────────────────────────────────────────────

  interface ConversationEventBase {
      /** The emitting channel plugin's catalog id (e.g. 'de.byte5.channel.teams'). */
      channelId: string;
      /** The `channel_bindings.channel_type` selector, when the adapter knows it. */
      channelType?: string;
      conversationId: string;
      conversationType?: ConversationType;
      /** The members this event is about (added or removed, per kind). */
      members: readonly ChannelUserRef[];
      /** ISO 8601 timestamp of the platform event. */
      occurredAt: string;
      /** The original platform event, opaque to the kernel. */
      rawEvent?: unknown;
      /**
       * ADR-0386 — the platform container this happened in, when that is wider
       * than `conversationId` and the platform installs bots per container
       * (Teams: the group id of the team a channel conversation belongs to).
       * Absent = the conversation itself.
       */
      scopeId?: string;
  }

  /** The agent itself was added to the conversation. `addedBy` is best-effort:
   *  Teams carries it in `conversationUpdate`; channels that cannot resolve the
   *  inviter simply omit it. */
  export interface BotAddedEvent extends ConversationEventBase {
      kind: 'bot_added';
      addedBy?: ChannelUserRef;
      /**
       * ADR-0386 — WHICH of the channel's bots was added: its routing key, the
       * same string as `asChannelKey` on sends (Teams `28:<appId>`, Telegram
       * `tg:<botId>`). The kernel resolves the agent from it and brings that
       * agent's team along. Absent = the adapter cannot say; nobody is
       * co-invited then.
       */
      botChannelKey?: string;
  }

  export interface MembersAddedEvent extends ConversationEventBase {
      kind: 'members_added';
      /**
       * ADR-0389 item 5 — who added these people, when the channel can say
       * (best-effort, like `BotAddedEvent.addedBy`). The kernel covers them with
       * the room access of an agent in the room only when this person may use
       * that agent by its own availability. Absent = nobody is covered by the
       * addition.
       */
      addedBy?: ChannelUserRef;
  }

  export interface MembersRemovedEvent extends ConversationEventBase {
      kind: 'members_removed';
      /**
       * ADR-0386 — the routing keys of the channel's own bots among the removed
       * members (`28:<appId>`). The kernel ends what an agent's presence in the
       * room carried. Absent = no bot of this channel left, or the adapter
       * cannot say.
       */
      removedBotChannelKeys?: readonly string[];
  }

  /** #330 field report round 3 — the agent observed it is ALREADY a member of a
   *  group conversation (an inbound group message is transport-verified proof of
   *  membership; a bot added long ago never gets another `bot_added`). This is
   *  an ELIGIBILITY signal only: consumers may record that a facilitation COULD
   *  bind here, but must not eagerly bind or announce anything — the deliberate
   *  entry stays `bot_added`. `addedBy` carries the message's verified sender
   *  (the person engaging the agent), best-effort like on `bot_added`. */
  interface BotPresentEvent extends ConversationEventBase {
      kind: 'bot_present';
      addedBy?: ChannelUserRef;
  }

  export type ConversationMembershipEvent = BotAddedEvent | MembersAddedEvent | MembersRemovedEvent | BotPresentEvent;

  // ──────────────────────────────────────────────────────────────────────
  // noReply.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Sentinel a channel agent emits when it deliberately has nothing to say.
   *
   * The strict form is the literal string `NO_REPLY` as the entire answer
   * (whitespace trimmed). In practice models sometimes append the sentinel
   * after an explanatory sentence — the "I won't reply because…" anti-pattern.
   * That trailing-line shape is matched too (regex below) and surfaced with a
   * warn-log so the audit trail keeps the model's full message, while the user
   * stays silent (since the model's *intent* was clearly to say nothing).
   *
   * What's NOT matched: bare substring `NO_REPLY` inside a real answer
   * (e.g. quoting a routine name "no_reply-tracker"). The trailing-line
   * anchor avoids those false positives.
   */
  export const NO_REPLY_SENTINEL = "NO_REPLY";

  export function isNoReply(answer: {
      text: string;
  } | null | undefined): boolean;

  /** Lightweight structured log so dropped replies are observable. */
  export function logNoReplyDrop(channel: string, meta?: Record<string, unknown>): void;

  // ──────────────────────────────────────────────────────────────────────
  // outgoing.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Outbound semantic contracts. Connector plugins translate these to their
   * native wire format (AdaptiveCard for Teams, Block Kit for Slack, inline
   * keyboards for Telegram, HTML for email, …). The orchestrator emits these
   * shapes channel-agnostically — no Teams / Slack / Telegram leakage leaks
   * back into the core.
   *
   * Stability contract: additive changes only within a major. Adding a new
   * optional field is safe; renaming / removing requires a major bump and
   * a coordinated update across all connector packages.
   */

  /**
   * #1105 — provenance of a turn's final answer (`SemanticAnswer.text` /
   * `done.answer`).
   *
   * `'model'` (the default; an omitted field means this) — the answer is the
   * model's own text, the same tokens streamed as `text_delta`.
   *
   * `'privacy-render'` — the answer was materialized server-side by Privacy
   * Shield v4 (`v4_render_answer`) from ground-truth values the model never
   * saw. It can DIVERGE from the `text_delta` chunks streamed earlier in the
   * turn: those deltas are a live preview and are superseded by the final
   * answer. A streaming client that reconstructs the answer from deltas MUST
   * treat the final answer as authoritative whenever this is not `'model'`.
   *
   * `'verifier-blocked'` — the answer verifier, in `enforce` mode, withheld the
   * model's answer: a refuted claim, a missing or invented citation, data the
   * run never fetched, or a check that could not run or whose every check
   * failed. (An answer it merely could not fully confirm is released as
   * `'model'`, unchanged; the verifier badge carries its state.)
   * The answer is
   * then a localized notice saying so (`composeVerifierBlockedText`), always
   * with `answerIsError: true`; the model's own text never reaches the client,
   * not even as earlier deltas — the stream carries exactly one `text_delta`,
   * the notice.
   */
  export type AnswerSource = 'model' | 'privacy-render' | 'verifier-blocked';

  /**
   * The top-level shape the orchestrator hands to a connector for rendering.
   * Every field except `text` is optional; a plain text reply is a valid
   * SemanticAnswer. Connectors that cannot render a richer primitive (e.g. a
   * Telegram bot without inline-keyboards for a SlotPicker) SHOULD degrade
   * gracefully (render the question as plain text + slot labels numbered
   * 1..N).
   */
  export interface SemanticAnswer {
      /** The assistant's prose response. Connectors MUST render this. */
      text: string;
      /**
       * #2045 — who this message is from: the agent the management layer routed
       * the turn to, or `system` for a management-layer notice. Stamped by the
       * harness from the routing decision, never from model output. Channels show
       * it the natural way (the agent's own bot, the name and avatar a chat UI
       * shows anyway); `speakerLine()` adds a plain name line only where the
       * speaker would otherwise be unclear (spec 2042 INV-4, §5.14).
       */
      speaker?: Speaker;
      /**
       * #2045 — present when `speaker` is `system`: the notice `text` renders
       * (agent disabled, deleted, not available, no agent addressed, identity
       * guard, …). Channels MAY style it as a notice rather than an answer.
       */
      systemNotice?: SystemNotice;
      /**
       * #2047 / ADR-0379 — colleagues' contributions the harness did not post
       * itself, in order. A consulted agent speaks through its own identity, so a
       * messenger finds nothing here but failures:
       *  - `delivered` (web chat): show it as the colleague's OWN message, its
       *    words unchanged, never as a block inside the speaking agent's message;
       *  - `failed`: show `text`, the harness's line that the colleague could not
       *    answer; never drop it.
       * What a colleague's own bot already posted is not listed.
       */
      contributions?: readonly Contribution[];
      /**
       * #2085 — side-channel data (spec 2042 §5.13): what a data action the
       * agent ran returned, in order, under the agent's identity. No model saw
       * it. `text` already carries a plain markdown rendering of it, so a
       * connector that ignores this field still shows the data; one that renders
       * `data` natively shows `textWithoutData` beside it instead.
       */
      data?: readonly DataPayload[];
      /**
       * #2085 — `text` without the rendering of `data` (AI disclosure included).
       * Present exactly when `data` is. A connector that renders `data` itself
       * shows this instead of `text`, so the data does not appear twice.
       */
      textWithoutData?: string;
      /** Visual verifier state — connectors may render as badge / icon / colour. */
      verifier?: VerifierBadge;
      /**
       * Spec 2042 §5.14, criterion 29 — the persisted turn id
       * (`ChatTurnResult.turnId`) of this answer: the reference to its trace in
       * the operator UI. Never rendered into the message body; channels with an
       * answer-details element may link it there.
       */
      turnId?: string;
      /**
       * True when persisted memory could actually have CHANGED this answer —
       * topical recall (an entity / FTS hit from outside the live conversation
       * window), a cross-session plan / process / insight, or a successful read of
       * a memory file. Connectors use it to gate memory-bypass affordances (Teams'
       * "🔄 Fresh Check" button).
       *
       * The verbatim tail of the running conversation and the read-convention's
       * `/memories` directory listing do NOT set it: they occur on nearly every
       * turn and a memory-free re-run would not change the answer on either.
       * Absent/false therefore means the affordance should not be offered.
       */
      memoryUsed?: boolean;
      /**
       * The answer-size level this answer was generated under (see
       * `ChatTurnResult.answerVerbosity`). Channels offer "Kürzer" / "Mehr
       * Details" relative to it; absent on a kernel that predates the field.
       */
      answerVerbosity?: AnswerVerbosityInfo;
      /** Soft-disclaimer line appended to the answer (e.g. "unverified claims"). */
      disclaimer?: string;
      /** Image / file attachments to display alongside the text. */
      attachments?: OutgoingAttachment[];
      /** Suggested next prompts, typically rendered as buttons/chips. */
      followUps?: FollowUpOption[];
      /**
       * One-shot interactive card the user must resolve before continuing
       * (choice ask, slot picker, topic-selection). At most ONE interactive
       * element per answer — connectors may refuse to render two competing
       * interactions.
       */
      interactive?: OutgoingInteractive;
      /**
       * Signalled when an external-integration tool (today: Microsoft Calendar)
       * failed this turn with `consent_required`. Semantically channel-agnostic
       * — each connector decides how to surface it:
       *   - Teams: render an OAuthCard sidecar so the user can grant the scopes
       *     in one click via the Bot-Framework `userTokenClient` flow.
       *   - Telegram / plain-web: no OBO equivalent — connectors should render
       *     the `text` answer unchanged (the orchestrator already wrote a
       *     `sso_unavailable`-style explanation in `text`).
       * Sidecar — does NOT short-circuit the turn.
       */
      oauthConsentPending?: boolean;
      /**
       * #2312 / ADR-0301 — MCP servers this turn could not use because the user has
       * not connected them. Teams renders a Connect action that opens the
       * Teams-SSO-bound connect dialog; channels without one ignore it (the
       * answer text already says so). Additive.
       */
      mcpConnectRequired?: readonly {
          readonly serverId: string;
          readonly serverName: string;
      }[];
      /**
       * Palaia capture-disclosure (OB-81) — what the orchestrator persisted into
       * the knowledge graph for this turn. Surfaced as an expandable section by
       * connectors that can render disclosure UI (Teams Adaptive Card
       * ToggleVisibility section, inline-chat collapsible row). Omitted when the
       * capture-pipeline is inactive / disabled / pre-OB-71. Connectors that
       * cannot render rich UI MAY ignore this field.
       */
      captureDisclosure?: CaptureDisclosure;
      /**
       * Privacy-Proxy aggregate receipt for this turn — what the
       * `privacy.redact@1` provider did with the outbound payload (detected,
       * masked, routed). PII-free by construction. Connectors that can
       * render rich UI surface it as a collapsible disclosure under the
       * answer; others MAY ignore the field. Omitted when no privacy provider
       * is installed.
       */
      privacyReceipt?: PrivacyReceipt;
      /**
       * Privacy Shield v4 — real values rendered into `text` that the LLM never
       * saw (resolved server-side from ground truth behind the data-plane
       * boundary). Connectors MAY highlight their occurrences (e.g. a violet
       * tint) so the asker sees which data was protected. Omitted when the turn
       * produced no server-materialized answer or exposed no masked field.
       */
      maskedValues?: readonly string[];
      /**
       * #1105 — `'privacy-render'` when `text` was materialized server-side by
       * Privacy Shield v4 this turn (the streaming sibling is `done.answerSource`);
       * `'verifier-blocked'` when the answer verifier withheld the answer in
       * `enforce` mode and `text` is the notice saying so. Omitted / `'model'` for
       * the ordinary case. Non-streaming channels render `text` directly so this
       * is informational for them; it exists so a channel that also exposes the
       * raw stream can reconcile the two. See `AnswerSource`.
       */
      answerSource?: AnswerSource;
      /**
       * #1097 — `true` when `text` is not an answer but a server-composed
       * FAILURE: a rendered tool error or MCP auth prompt (alongside
       * `answerSource: 'privacy-render'`), or the notice for an answer the
       * verifier withheld (alongside `answerSource: 'verifier-blocked'`, always).
       * Connectors MAY render it as an error (their own wording, their own
       * styling) instead of presenting it as a result. Never set without one of
       * those two `answerSource` values; omitted otherwise, so a connector that
       * ignores it behaves exactly as before.
       */
      answerIsError?: boolean;
      /**
       * idaria UI canvas surface payload (idaria-canvas-protocol/1.0). Present when a
       * canvas-aware turn produced an initial primitive tree. Channels not declaring
       * the `'canvas'` capability ignore it. Additive optional field (see stability
       * contract above) — sidecar, does NOT short-circuit the answer.
       */
      surface?: OutgoingSurface;
      /**
       * Cross-session recall probe — plans/processes/insights the per-turn probe
       * surfaced from PRIOR sessions. Connectors that can render rich UI show it
       * as a collapsible "from earlier sessions" card (web-ui RecalledContextCard,
       * Teams Adaptive Card); others MAY ignore it. Omitted when nothing was
       * recalled. Sidecar — does NOT short-circuit the answer.
       */
      recalled?: RecalledContext;
      /**
       * #332 Layer 1 — tamper-evident agent transparency. A curated projection of
       * the deterministic run-trace's sub-agent invocations, built by the HARNESS
       * (not the LLM) from the choke-point trace. Lets EVERY channel — including
       * Teams / Telegram, which never see the raw `runTrace` — show which
       * specialist(s) were actually consulted this turn. If the orchestrator only
       * *claims* "I asked the Strategist" but never invoked the tool, this array is
       * empty and the contradiction is visible. Omitted when no sub-agent ran.
       * Sidecar — does NOT short-circuit the answer.
       */
      agentsConsulted?: readonly AgentConsultation[];
      /**
       * AI-Act Art. 50 — harness-owned AI disclosure for this turn (#643, epic
       * #642). The structured carrier for channels with a rich UI (badge, footer);
       * the SAME line is folded into `text` by `toSemanticAnswer` so the marking
       * also reaches the wire-only channels that have no provenance slot. Built
       * OUTSIDE the LLM's output stream — a model cannot suppress or reword it.
       *
       * Present on every turn the disclosure is active, EVEN when the line was not
       * folded into `text` this turn (folding is first-turn-per-scope; the
       * structured field is every-turn): a field that appears only when folded
       * cannot tell a client the marking is still in force. Omitted only when an operator turned it `'off'`. Sidecar —
       * does NOT short-circuit the answer.
       */
      aiDisclosure?: AiDisclosure;
  }

  /**
   * #332 Layer 1 — one curated entry per sub-agent invocation this turn.
   * Derived from the deterministic `runTrace.agentInvocations` (the choke-point
   * record), NEVER from the orchestrator's prose. Carries only what a footer
   * needs; the raw run-trace stays behind the connector boundary.
   */
  export interface AgentConsultation {
      /** Stable agent id when resolvable (e.g. `de.byte5.agent.strategist`). */
      agentId?: string;
      /** Human label for the footer (e.g. `Strategist`). Always present. */
      label: string;
      /** Deterministic outcome of the invocation. */
      status: 'success' | 'error';
      /** Wall-clock duration of the invocation, when recorded. */
      durationMs?: number;
      /** COUNT of tool calls the sub-agent made — never the orchestrator's prose. */
      toolCalls?: number;
  }

  /**
   * Image/file side-channel. A channel either hands `url` to its platform (the
   * URL must then be reachable from there) or reads the bytes in-process with
   * `CoreApi.readAttachment(url)` and uploads them (#1993, ADR-0222).
   */
  export interface OutgoingAttachment {
      kind: 'image' | 'file';
      /** URL the channel fetches / displays, or passes to `CoreApi.readAttachment`.
       *  May be signed + TTL-bound. */
      url: string;
      /** Human-readable name. Connectors display this when rendering inline. */
      altText: string;
      mediaType?: string;
      sizeBytes?: number;
      /**
       * Connector-agnostic producer hint (e.g. `'diagram.mermaid'`,
       * `'odoo.report.pdf'`). Connectors may use this for icon/badging but
       * MUST NOT branch on it for rendering correctness.
       */
      producer?: string;
      /** Producer-specific cache-hit signal — for observability only. */
      cacheHit?: boolean;
  }

  /** Verifier result the connector renders as a visual badge. */
  export interface VerifierBadge {
      status: 'verified' | 'partial' | 'corrected' | 'failed';
      /** Optional short tooltip / long-press hint. */
      hint?: string;
  }

  /** Suggested follow-up prompt, typically rendered as a button. */
  export interface FollowUpOption {
      /** Short label (<=40 chars). */
      label: string;
      /**
       * Full user-message submitted when the user clicks. MUST stand alone —
       * the LLM should be able to answer it without the prior turn's context.
       */
      prompt: string;
  }

  /** Discriminated union of interactive elements a connector may render. */
  export type OutgoingInteractive = OutgoingChoiceCard | OutgoingSlotPicker | OutgoingTopicAsk | OutgoingRoutineList | OutgoingMcpInputForm;

  /**
   * Mid-call input request from an MCP tool (#544 W2-1). Connector renders a form
   * of free-text fields; the submitted values ride back as the next user message
   * in the `MCP_INPUT_REPLY_PREFIX` envelope, which the orchestrator resolves.
   *
   * Distinct from {@link OutgoingChoiceCard} because the shapes genuinely differ:
   * N free-text fields demanded by a third party, versus 2-4 mutually exclusive
   * options the model chose.
   *
   * `serverName` MUST be rendered. A server can put arbitrary prose in `prompt`
   * and collect arbitrary text; a card that does not name the asker lets a hostile
   * server phish credentials behind idaria's own chrome. Connectors that cannot
   * render a form MUST still show the plain-text prompt `toSemanticAnswer` folds
   * into `text` — never silently drop the request.
   */
  export interface OutgoingMcpInputForm {
      kind: 'mcp_input';
      /** Opaque single-use id the answer must carry back. */
      correlationId: string;
      /** Display name of the MCP server making the request. Mandatory on screen. */
      serverName: string;
      serverId: string;
      toolName: string;
      /** Server-supplied prose, when it sent any. Untrusted text — render as text. */
      prompt?: string;
      fields: Array<{
          name: string;
          label?: string;
          description?: string;
          /** Advisory masking hint; the value still reaches the server verbatim. */
          secret?: boolean;
          required?: boolean;
      }>;
  }

  /**
   * Multi-option question card. Connector renders as buttons / select / radio.
   * Value is echoed back as the user's next message; `label` is user-visible.
   */
  export interface OutgoingChoiceCard {
      kind: 'choice';
      question: string;
      rationale?: string;
      options: Array<{
          label: string;
          value: string;
      }>;
  }

  /**
   * Calendar-slot selection. Connector renders slots as tappable rows.
   * Each slot carries a stable id the connector echoes back when the user
   * picks it. Time-strings are ISO-8601, tz is IANA.
   */
  export interface OutgoingSlotPicker {
      kind: 'slots';
      question: string;
      subjectHint?: string;
      slots: Array<{
          slotId: string;
          start: string;
          end: string;
          timeZone: string;
          label: string;
          /** 0..1 ranking hint. Connectors MAY visualise (bold for >=0.8). */
          confidence: number;
      }>;
  }

  /**
   * Topic-scope disambiguation. Used when the orchestrator wants the user
   * to confirm which subject the answer should target (e.g. multiple matches
   * in company enrichment). Semantically a choice-card with a topic context.
   */
  export interface OutgoingTopicAsk {
      kind: 'topic';
      question: string;
      topics: Array<{
          label: string;
          value: string;
          hint?: string;
      }>;
  }

  /**
   * Routine-list smart card. Rendered when the agent answers a "show me my
   * routines" intent via `manage_routine.list` — the tool stores this on
   * its instance, the orchestrator drains it at turn end, and the channel
   * renders one row per routine with inline Pause/Resume/Löschen actions.
   *
   * `filter` is the active server-applied filter (the card lets the user
   * flip it via filter-pills that re-invoke the tool with a new value).
   * `routines` is the already-filtered list — the channel doesn't need to
   * filter again.
   *
   * Sidecar: this DOES NOT short-circuit the turn — the agent may still
   * narrate around it ("Hier deine 3 aktiven Routinen"). Connectors that
   * cannot render rich cards (Telegram, plain HTTP) ignore this and the
   * model's `text` answer carries the same information.
   */
  interface OutgoingRoutineList {
      kind: 'routine_list';
      filter: 'all' | 'active' | 'paused';
      totals: {
          all: number;
          active: number;
          paused: number;
      };
      routines: Array<{
          id: string;
          name: string;
          cron: string;
          prompt: string;
          status: 'active' | 'paused';
          lastRunAt: string | null;
          lastRunStatus: 'ok' | 'error' | 'timeout' | null;
      }>;
  }

  /** #1993 / ADR-0222 — the result of `CoreApi.readAttachment`. */
  export type AttachmentReadResult = {
      ok: true;
      bytes: Uint8Array;
      /** `Content-Type` of the stored object, without parameters. */
      mediaType?: string;
      /** File name from `Content-Disposition`, without any path part. */
      fileName?: string;
  } | {
      ok: false;
      /**
       * `not_kernel_attachment` — not served under a granted public path of
       * this kernel (use the URL); `not_found` — expired, unknown or refused
       * signature; `too_large` — above the kernel's read cap; `failed` —
       * timeout or server error.
       */
      reason: 'not_kernel_attachment' | 'not_found' | 'too_large' | 'failed';
  };

  // ──────────────────────────────────────────────────────────────────────
  // peopleDirectory.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * People-directory contract — opt-in per channel-kind plugin.
   *
   * Conductor human steps address a person by `principal.ref`. Operators know
   * people by name ("Eskalation an Teresita Biel"), the platform knows them by
   * routing key (Teams: email/UPN, Slack: member id, Discord: user id). The
   * channel plugin is the only party that can translate one into the other —
   * it owns the identity provider, the permissions and the canonical key — so
   * it contributes a searchable directory and the kernel aggregates them, in
   * the mould of `conversationRoster.ts` / `channelKeyDirectory.ts`.
   *
   * **No platform-level discovery via Graph / external APIs.** Same rule as the
   * channel-key directory: a Teams plugin MAY call Graph `/users`; the kernel
   * never does. Hosts without any registered provider behave correctly: the
   * search answers `people: []`, `partial: false` — a real "nobody known".
   */
  /** One person a channel can route to. */
  export interface PeopleDirectoryEntry {
      /**
       * The principal id Conductor writes into `human.principal.ref` for
       * `kind: 'user'`. It MUST equal the channel's binding key for that person
       * (the `principalRef` the channel hands the kernel on inbound turns, falling
       * back to the channel-native userId — see the kernel's `bindingKeyForTurn`),
       * and it must be canonicalizable via `canonicalizePrincipalRef('user', …)`
       * (trim + lowercase), otherwise reminders and await matching miss the
       * person. Teams: the user's email/UPN. Never a display name.
       */
      readonly principalRef: string;
      /** Human-readable name for the picker. */
      readonly displayName: string;
      /** Email, when the channel knows it and it differs from `principalRef`. */
      readonly email?: string;
      /** Channel-native stable id (e.g. the AAD object id), when it differs. */
      readonly channelUserId?: string;
      /** Free-form disambiguation shown beside the name (department, site). */
      readonly hint?: string;
  }

  /** Why a provider could not answer. Never means "no such person". */
  export type PeopleDirectoryUnavailableCode = 
  /** The backing directory/API failed, timed out or refused the read. */
  'source_error'
  /** Registered but missing config/permissions (e.g. no `User.Read.All`). */
   | 'not_configured'
  /** The channel has no searchable directory at all. */
   | 'not_supported';

  /**
   * A provider's answer to one search. `resolved` with `people: []` is a real
   * answer (nobody matches); `partial: true` means the provider could only read
   * part of its directory (page cap, throttling) so an absence proves nothing.
   * Same "absence is a type" discipline as `roleHolderSource.ts`.
   */
  export type PeopleDirectoryLookup = {
      readonly outcome: 'resolved';
      readonly people: readonly PeopleDirectoryEntry[];
      readonly partial: boolean;
  } | {
      readonly outcome: 'unavailable';
      readonly code: PeopleDirectoryUnavailableCode;
      /** Operator-readable. Belongs in logs, never in an HTTP body. */
      readonly message: string;
  };

  /**
   * Optional per-channel people-directory capability. A channel plugin registers
   * one via `core.registerPeopleDirectoryProvider?.(channelId, provider)`
   * (feature-detect — older kernels do not define the method).
   *
   * `search` matches `query` case-insensitively against display name and
   * email/UPN (substring or prefix — the provider's choice; Graph `$search`
   * semantics are fine) and returns at most `limit` entries. Implementations
   * should RETURN `unavailable` rather than throw; the kernel registry defends
   * against throwing anyway.
   */
  export interface PeopleDirectoryProvider {
      /** The `channel_bindings.channel_type` this provider serves (e.g. 'teams'). */
      readonly channelType: string;
      search(query: string, opts: {
          readonly limit: number;
      }): Promise<PeopleDirectoryLookup>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // plugin.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Runtime contract for channel plugins.
   *
   * Channels are user-facing inbound/outbound surfaces (Teams, Slack, Telegram,
   * WhatsApp, Discord, custom webhooks, …). Each channel package implements
   * `ChannelPlugin`; the core hands it a `PluginContext` (secrets + config via
   * dependency-chain resolution) and a `CoreApi` (the handle the channel uses
   * to drive orchestrator turns + register routes).
   *
   * Agents stay channel-agnostic: they never see the `ChannelUserRef` or the
   * native event payload. Channel-native rendering (Adaptive Card, Block Kit,
   * Telegram keyboard, …) is translated inside the channel plugin's adapter.
   */
  export interface ChannelPlugin {
      /**
       * Called once at middleware startup (for installed channel packages) OR on
       * demand when a channel is installed at runtime. Mounts webhook routes,
       * opens long-lived connections, or starts polling loops — all via the
       * supplied CoreApi so the core can tear them down cleanly at deactivation.
       */
      activate(ctx: PluginContext, core: CoreApi): Promise<ChannelHandle>;
  }

  /**
   * Opaque handle returned by `activate`. The core retains it and calls
   * `close()` on deactivate / uninstall / middleware shutdown.
   */
  export interface ChannelHandle {
      /** Release all runtime resources (close sockets, stop polling, etc.). */
      close(): Promise<void>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // principal.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * #333 Phase 1 — `Principal`: the typed form of "who a decision is about".
   *
   * Conductor already has this concept in its schema
   * (`conductor/migrations/0001_conductor.sql:77`,
   * `principal_kind IN ('user', 'role')`) and in a canonicalizer
   * (`conductor/principalId.ts:11`), but only as two loose columns and a bare
   * `string`. Nothing outside Conductor can name a principal, which is why
   * `specs/575-scope-and-identity-foundation/spec.md` §6 assigns the type to
   * #333 and makes it the hand-off to #575:
   *
   * > **#333 produces Principals. #575 consumes Principals and produces
   * > decisions. #575 never resolves an identity; #333 never evaluates a
   * > permission.**
   *
   * Nothing in this file evaluates a permission. It is pure, synchronous, and
   * carries no entitlements — a `Principal` says *who*, never *may they*.
   *
   * It lives in the channel SDK for the same reason `ScopeId` does: the
   * orchestrator, the kernel and `middleware/src` all already depend on this
   * package, and it depends on none of them. Adding exports here is additive —
   * the published plugin contract (D2) is untouched.
   *
   * ## The two kinds do NOT share a canonicalization rule
   *
   * This is the finding that makes a shared `ref: string` field the wrong shape,
   * and it is measured, not assumed:
   *
   *  - **`user`** ids are canonicalized **trim + lowercase**. They arrive from
   *    unrelated sources — a channel plugin's `principalRef` (a Teams email), an
   *    operator-typed role holder, an AAD object id — and the SQL that decides
   *    whether a reminder reaches a person is a case-sensitive `=`
   *    (`channelBindingStore.ts:23,38,50`). Email and UPN ids are
   *    case-insensitive and GUIDs are already lowercase, so folding case is safe
   *    and lossless for every id in that space.
   *  - **`role`** keys are canonicalized **trim only**. `createRole`
   *    (`conductor/roleStore.ts:26`) writes `key` verbatim — it never folds case
   *    — and `resolve()` matches with `role_key = $1`. Lowercasing a role key
   *    here would stop matching every mixed-case row already sitting in a live
   *    deployment's `conductor_roles` table. The asymmetry is not an oversight;
   *    it is the existing data.
   *
   * Collapsing the two rules into one would be a silent routing bug in whichever
   * direction it was collapsed: lowercase roles and approvals stop reaching their
   * holders, preserve user case and a reminder addressed to `Jane@Co.com` never
   * matches the binding stored as `jane@co.com`.
   */
  /** The two principal kinds Conductor's schema already constrains to. */

  /**
   * Who a turn, an approval or a grant is about.
   *
   * The two variants carry differently-named fields on purpose. A single
   * `ref: string` would read identically at every call site while obeying two
   * different canonicalization rules (see the file header), which is exactly the
   * kind of invisible difference that survives review.
   */
  export type Principal = {
      readonly kind: 'user';
      readonly userId: string;
  } | {
      readonly kind: 'role';
      readonly roleKey: string;
  };

  // ──────────────────────────────────────────────────────────────────────
  // provenance.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * AI-Act Art. 50 — machine-readable provenance marking for the two public
   * egress paths whose ENVELOPE idaria controls end to end: the public chat API
   * (`POST /api/public/v1/chat`) and the public MCP server. Issue #647.
   *
   * These two differ from the messenger connectors (Teams, Slack, Telegram,
   * WhatsApp): their wire formats carry no provenance slot, so those channels get
   * the in-text disclosure instead (epic #642, sub-issues #643/#644). Here we own
   * a real metadata slot, so we set a machine-readable marker IN ADDITION to
   * whatever the answer text carries.
   *
   * Deliberately self-contained and envelope-only: it does NOT depend on the
   * channel-agnostic disclosure carrier (#643) or the per-turn resolution in the
   * orchestrator (#644), both of which land separately — which is what makes #647
   * parallelizable, as the epic states. The marker asserts exactly one thing a
   * caller may rely on — the response is served by an idaria AI system — and
   * nothing it may not: it does NOT name the model (that rides the `done` event's
   * existing `model` field, and the persisted RunTrace extension is #650), and on
   * the MCP path it is an envelope-level Art. 50 §1 disclosure ("you are
   * interfacing an AI system"), not a per-byte claim about the provenance of an
   * individual tool result's data.
   */
  /**
   * Response header set at envelope-open on both AI paths.
   *
   * Set BEFORE any turn work runs, which is what makes it survive the in-band
   * error path: on the chat API the stream is already a committed 200 by the time
   * an orchestrator `{type:'error'}` event or a mid-turn throw happens, so a
   * header set at `flushHeaders()` time is present regardless of how the turn
   * ends. Uses the conventional `X-` prefix already carried on this route
   * (`X-Accel-Buffering`); a header value is a plain string, never JSON.
   */

  /**
   * The structured marker carried in a rich per-turn / per-call slot: the chat
   * API's NDJSON `done` event, and the MCP result's `_meta`. Additive and
   * optional by contract — an existing client that does not know the field ignores
   * it, which is exactly what keeps the NDJSON framing and the JSON-RPC result
   * envelope backward-compatible.
   */
  export interface EnvelopeProvenance {
      /**
       * The response was produced by an AI system (AI-Act Art. 50). Typed as the
       * literal `true` rather than `boolean` so the marker can only ever ASSERT
       * provenance — there is no `aiGenerated: false` state on these paths.
       */
      readonly aiGenerated: true;
  }

  // ──────────────────────────────────────────────────────────────────────
  // scopeId.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * #575 Phase 1 — `ScopeId`: the typed form of a turn's session scope.
   *
   * Today `sessionScope` is a bare `string` used as the partition key for memory,
   * the knowledge graph and parked MCP input. Five
   * different producers spell it five different ways, and two of those spellings
   * (`'http-default'`, `'teams-unknown'`) are SHARED buckets that several distinct
   * callers land in — the cross-user hole #445 had to paper over with a denylist.
   *
   * The measured producer inventory and the reasoning behind this shape live in
   * `specs/575-scope-and-identity-foundation/spec.md` (§2.2, §3).
   *
   * Two design commitments make this safe to introduce:
   *
   *  1. **"No resolvable scope" is a TYPE, not a value.** `unscoped` forces every
   *     consumer to decide what to do about it instead of silently sharing a
   *     bucket. It carries `reason` because absence and shared-bucket are
   *     genuinely different: an absent scope can never be redeemed, a shared one
   *     can be made per-person by pairing it with a user id.
   *  2. **Machine scopes are their own kind.** `routine:`/`schedule:`/`conductor:`
   *     have no audience at all — no human is present — so "the rights of everyone
   *     present" is undefined for them rather than merely restrictive. Modelling
   *     them as a variant is what lets a consumer refuse machine scopes by kind
   *     instead of keeping a `SYNTHETIC_SCOPE_PREFIXES`-style denylist.
   *
   * Everything here is pure and synchronous.
   */
  /** Machine-driven scope origins. No human is present in any of them. */
  export type SystemScopeOrigin = 'routine' | 'schedule' | 'conductor' | 'conductor-builder';

  /** Why a scope carries no addressable audience. */
  export type UnscopedReason = 
  /** No scope was supplied at all. Cannot be redeemed by anything. */
  'absent'
  /** A shared bucket several callers land in. A user id can make it per-person. */
   | 'shared';

  export type ScopeId = {
      readonly kind: 'personal';
      readonly userId: string;
  } | {
      readonly kind: 'conversation';
      readonly conversationId: string;
      /** Present only when the producer stated it. See `parseSessionScope`. */
      readonly channelId?: string;
  } | {
      readonly kind: 'group';
      readonly groupRef: string;
  } | {
      readonly kind: 'org';
      readonly orgId: string;
  } | {
      readonly kind: 'system';
      readonly origin: SystemScopeOrigin;
      readonly id: string;
  } | {
      readonly kind: 'unscoped';
      readonly reason: UnscopedReason;
      /** The shared bucket's literal token. Absent when `reason` is `'absent'`. */
      readonly token?: string;
  };

  // ──────────────────────────────────────────────────────────────────────
  // sessionCapabilities.ts
  // ──────────────────────────────────────────────────────────────────────

  export interface ChannelReadinessProvider {
      /** The `channel_bindings.channel_type` this provider serves. */
      channelType: string;
      /** Can the identity `asChannelKey` moderate this conversation: installed
       *  there, allowed to read messages without a mention, able to post? */
      check(conversationId: string, opts: {
          asChannelKey: string;
      }): Promise<ChannelReadinessReport>;
      /** Optional: repair missing consent for that identity in the conversation
       *  (Teams: upgrade the app installation). RETURNS a failure, never throws. */
      repairConsent?(conversationId: string, opts: {
          asChannelKey: string;
      }): Promise<ChannelConsentRepairOutcome>;
  }

  /**
   * A meeting lifecycle event (#2043). The adapter emits every one it receives,
   * subscribed or not, once per receiving bot; the kernel delivers it only to
   * an engine that holds a message subscription for the conversation, removes
   * the duplicates and stores nothing.
   */
  export interface SessionEvent {
      /** The emitting channel plugin's catalog id. */
      channelId: string;
      channelType: string;
      conversationId: string;
      /** The live session (meeting) the event is about. */
      sessionRef: string;
      kind: SessionEventKind;
      /** Present for 'participant_joined' / 'participant_left'. */
      participants?: readonly ChannelUserRef[];
      /** ISO 8601 timestamp of the platform event. */
      occurredAt: string;
  }

  /**
   * The `MeetingSource` abstraction of #330 / #584: a channel or media plugin
   * declares what a session offers. Audio is one input among several; a source
   * that only knows the meeting chat is a complete source.
   */
  export interface MeetingSourceProvider {
      channelType: string;
      /** `undefined` when the provider knows nothing about the conversation; the
       *  kernel then reports the chat baseline. */
      snapshot(conversationId: string, opts: {
          asChannelKey?: string;
          sessionRef?: string;
      }): Promise<SessionCapabilitySnapshot | undefined>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // stores.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Channel-agnostic store interfaces. Today both the kernel and the Teams
   * channel collaborate via concrete classes (`ConversationHistoryStore`,
   * `TeamsAttachmentStore`) — these interfaces capture the minimal surface
   * so a Slack / Telegram / WhatsApp connector can provide its own impl
   * without pulling in kernel-internal concretions.
   *
   * Stability contract: treat these interfaces as shared between providers
   * and consumers. Adding a method is a minor (safe for existing impls);
   * renaming / removing is a major. Optional methods carry their own
   * existence check at the call-site.
   */
  /** A single round-trip: user message + assistant answer. */
  export interface ConversationTurn {
      userMessage: string;
      assistantAnswer: string;
      /** Unix epoch ms. Stores MAY ignore absent values. */
      timestampMs?: number;
  }

  /**
   * Per-conversation-scope history buffer. Scope is a channel-native
   * conversation id (Teams `conversationReference`, Slack channel+thread,
   * Telegram chat id, …) — connectors own the scoping convention. Stores
   * enforce a retention policy (TTL, max-turns, LRU eviction) — callers
   * MUST NOT rely on unlimited history.
   */
  export interface ConversationHistoryStore {
      /** Recent turns for this scope, newest last. Returns [] if scope unknown. */
      get(scope: string): ConversationTurn[];
      /**
       * Append a completed turn. Implementations SHOULD drop empty turns
       * (both strings empty) silently.
       */
      append(scope: string, turn: ConversationTurn): void;
      /** Drop all state for a scope. Optional — not every store supports it. */
      clear?(scope: string): void;
  }

  /**
   * An attachment the orchestrator / connector has persisted for later
   * retrieval (e.g. as an `OutgoingAttachment.url`). The shape is stable
   * across storage backends (Tigris, S3, local fs, in-memory).
   */
  export interface PersistedAttachment {
      /** Storage-internal key. Connectors SHOULD treat as opaque. */
      storageKey: string;
      fileName: string;
      contentType: string;
      sizeBytes: number;
      /** Content hash for de-duplication & cache-busting. */
      sha256: string;
      /**
       * Signed proxy URL; present iff the store was configured with a signing
       * key. Undefined means the caller must use `storageKey` + store-internal
       * retrieval.
       */
      signedUrl?: string;
      /** Producer hint (mirror of `OutgoingAttachment.producer`). */
      producer?: string;
  }

  /**
   * Input to `AttachmentStore.put`. Connectors MAY stream or pass a Buffer —
   * implementations typically accept both.
   */
  export interface AttachmentPutInput {
      fileName: string;
      contentType: string;
      /** Raw bytes. Streaming variants are backend-specific. */
      body: Buffer | Uint8Array;
      /** Producer hint. Recorded on the resulting PersistedAttachment. */
      producer?: string;
  }

  /**
   * Channel-agnostic attachment persistence. Today Teams owns a concrete
   * `TeamsAttachmentStore` (Tigris-backed with signed-URL generation); the
   * Diagrams plugin owns its own `TigrisStore` (same bucket, different
   * purpose). Slack / Telegram connectors may ship their own impl or share
   * a backend via DI once a common bucket strategy is agreed.
   */
  export interface AttachmentStore {
      /** Persist a new attachment. Returns the canonical record. */
      put(input: AttachmentPutInput): Promise<PersistedAttachment>;
      /** Look up by storage key. Returns undefined if unknown / expired. */
      get(storageKey: string): Promise<PersistedAttachment | undefined>;
      /**
       * Produce a signed URL for an existing key, re-signing if the store
       * supports TTL refresh. Implementations without a signing key return
       * undefined — callers must then fall back to storage-native retrieval.
       */
      signUrl?(storageKey: string, ttlMs?: number): Promise<string | undefined>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // surface.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * idaria UI canvas surface contracts (idaria-canvas-protocol/1.0).
   *
   * These types are ADDITIVE to the channel SDK: the `SurfaceStreamEvent` family
   * is folded into `ChatStreamEvent` (chatAgent.ts) as new discriminated arms, and
   * `OutgoingSurface` rides on `SemanticAnswer`. Classic channels never declare
   * the `'canvas'` capability and default-ignore every `surface_*` event, so this
   * surface is inert for them.
   *
   * Nothing here changes an existing type — it only adds new ones.
   */

  /**
   * Opaque revision identifier for a canvas tree. Compared by EQUALITY ONLY — never
   * with `<` / `>` / arithmetic. v1 implements it as a monotonic integer rendered
   * as a string (single-writer model); v2+ shared canvases may use Lamport
   * timestamps / vector clocks / CRDT op-ids without any wire-format change. The
   * brand prevents accidental arithmetic or cross-use with a plain string.
   */
  export type RevisionId = string & {
      readonly __brand: 'RevisionId';
  };

  /**
   * Canonical reference to bulk data behind a primitive. Content-addressed id,
   * HMAC-signed token, expiry. The single shape used by every trait/event that
   * references bulk data.
   */
  export interface DataRef {
      /** content-addressed identifier, e.g. `"pixel-<sha256[:16]>"` */
      id: string;
      /** HMAC signature (see Security Surface for input composition) */
      signedToken: string;
      /** ISO 8601 timestamp */
      expiresAt: string;
      /** protocol 1.1 (idaria-ui#5): true → the server can re-resolve this data
       *  deterministically (a refresh recipe exists); the client may surface an
       *  instant-refresh affordance. Absent = unknown (agent-fallback refresh). */
      refreshable?: boolean;
      /** protocol 1.1: the canvas container this ref's data feeds (table/chart id) */
      containerId?: string;
  }

  /** Fields every surface event carries. `surfaceSeq` is server-assigned, monotonic per canvasSessionId. */
  interface SurfaceEventBase {
      canvasSessionId: string;
      surfaceSeq: number;
  }

  /** Initial render / full replace; starts a new revision. */
  export interface SurfaceSnapshotEvent extends SurfaceEventBase {
      type: 'surface_snapshot';
      producesRevision: RevisionId;
      /** full primitive tree (validated against the protocol whitelist by Tier 1) */
      tree: unknown;
      protocolVersion: string;
      opsCatalogVersion: string;
  }

  /** Incremental update; client rejects + requests a snapshot if `basedOnRevision` mismatches. */
  export interface SurfacePatchEvent extends SurfaceEventBase {
      type: 'surface_patch';
      basedOnRevision: RevisionId;
      producesRevision: RevisionId;
      /** tree-path-targeted mutations */
      patches: unknown[];
  }

  /** Bulk data available behind a signed reference. */
  export interface SurfaceDataRefCreatedEvent extends SurfaceEventBase {
      type: 'surface_data_ref_created';
      revision: RevisionId;
      dataRef: DataRef;
      schema?: unknown;
      sizeHint?: number;
  }

  /** A reference expired / changed. */
  export interface SurfaceDataRefInvalidatedEvent extends SurfaceEventBase {
      type: 'surface_data_ref_invalidated';
      revision: RevisionId;
      id: string;
      reason: string;
  }

  /** Result of a user-triggered action. */
  export interface SurfaceActionResultEvent extends SurfaceEventBase {
      type: 'surface_action_result';
      forActionId: string;
      basedOnRevision: RevisionId;
      status: string;
      message?: string;
      followUpPatch?: unknown;
  }

  /**
   * Tier 2 instructs Tier 1 to execute a Local Operations Catalog operation.
   * `effect: 'preview'` does NOT mutate the revision (transient, locally undo-able);
   * `effect: 'durable'` is always followed by a `surface_patch` that mutates it.
   */
  export interface SurfaceLocalActionEvent extends SurfaceEventBase {
      type: 'surface_local_action';
      revision: RevisionId;
      effect: 'preview' | 'durable';
      operation: string;
      params: unknown;
      target: TargetRef;
  }

  /** Render-side validation / dataRef denied / catalog op unknown / protocol mismatch. */
  export interface SurfaceErrorEvent extends SurfaceEventBase {
      type: 'surface_error';
      revision: RevisionId;
      severity: string;
      message: string;
      scope?: unknown;
  }

  /**
   * Resolution of a Class-D mutation, correlated to its `_pendingMutation` by
   * `forMutationId`. v2+ multi-user reserves `originAuthor` / `originSession` so a
   * member can be shown who applied a change and from which session — empty in v1.
   */
  export interface SurfaceMutationResolvedEvent extends SurfaceEventBase {
      type: 'surface_mutation_resolved';
      revision: RevisionId;
      forMutationId: string;
      status: 'success' | 'modified' | 'rejected' | 'invalid' | 'conflict';
      /** present when modified or conflict */
      actualValue?: unknown;
      /** present when rejected or invalid */
      error?: {
          message: string;
          code?: string;
      };
      /** v2+ multi-user provenance — empty in v1 single-user */
      originAuthor?: string;
      originSession?: string;
  }

  /**
   * The `surface_*` event family added to `ChatStreamEvent`. Folded in as new arms
   * in chatAgent.ts via `| SurfaceStreamEvent`.
   */
  export type SurfaceStreamEvent = SurfaceSnapshotEvent | SurfacePatchEvent | SurfaceDataRefCreatedEvent | SurfaceDataRefInvalidatedEvent | SurfaceActionResultEvent | SurfaceLocalActionEvent | SurfaceErrorEvent | SurfaceMutationResolvedEvent;

  /**
   * Canvas surface payload carried on a `SemanticAnswer` (and as
   * `ChatTurnResult.surface`) when a canvas-aware turn produced an initial tree.
   * Channels not declaring `'canvas'` ignore it.
   */
  export interface OutgoingSurface {
      canvasSessionId: string;
      producesRevision: RevisionId;
      /** full primitive tree */
      tree: unknown;
      protocolVersion: string;
      opsCatalogVersion: string;
  }

  /** Kernel-shaped counterpart of `OutgoingSurface` on `ChatTurnResult`. */
  export type PendingCanvasSurface = OutgoingSurface;

  // ──────────────────────────────────────────────────────────────────────
  // targetedSend.ts
  // ──────────────────────────────────────────────────────────────────────

  /** Deliberately narrower than SemanticAnswer: a targeted message is a report /
   *  status ping, not a full conversational reply. */
  export interface TargetedMessage {
      text: string;
      attachments?: OutgoingAttachment[];
      /** People to @mention (#2043). Each `text` occurs in `text`; the provider
       *  turns that occurrence into a platform mention. A provider without
       *  mentions leaves the text as it is. */
      mentions?: readonly TargetedMention[];
      /** Post the message as a poll (#2043). A provider without polls returns
       *  `unreachable` (`channel_error`) instead of posting plain text; an
       *  invalid poll is refused the same way and nothing is posted. */
      poll?: TargetedPoll;
      /** Post the message as a question card (#2089). Only handed to a provider
       *  that declares `supports.card` with every question kind of the card; the
       *  kernel validates the card first. `delivered.cardMessageId` is the id a
       *  later `updateCard` names. Never together with `poll`. */
      card?: QuestionCard;
      /** Who the message is from (spec 2042 INV-4), stamped by the kernel. A
       *  message through the channel's shared bot is `system`; a message as an
       *  agent's own identity is that agent (its bot is the speaker). */
      speaker?: Speaker;
  }

  export interface TargetedPoll {
      /** 1..128 characters; round-tripped as `cardAnswer.cardId`. */
      pollId: string;
      question: string;
      /** 2..6 options, ids unique. */
      options: readonly {
          id: string;
          label: string;
      }[];
      hint?: string;
      /** Several options may be chosen (an approval vote). A channel posts it as
       *  a multi-answer poll and reports `{ optionIds }`; one that cannot, does not
       *  post a single-choice poll for it. Absent = one option. */
      multipleAnswers?: boolean;
  }

  export interface TargetedMention {
      user: ChannelUserRef;
      /** The display text standing in the message (e.g. '@Anna Köhler'). */
      text: string;
  }

  /** Options for a user-addressed send (#2043). */
  export interface TargetedSendOptions {
      /** Identity the DM must come from (Teams: `28:<appId>`). Same contract as
       *  `ConversationSendOptions.asChannelKey`: a provider that implements it
       *  returns `unreachable` rather than substituting another identity. */
      asChannelKey?: string;
  }

  /** Per-delivery outcome. Providers RETURN unreachability (like holdersFor in
   *  roleHolderSource.ts) — they never throw for it, so one unreachable holder
   *  cannot abort the remaining fan-out deliveries. */
  export type TargetedDeliveryOutcome = 
  /** `messageId` is the platform id of the sent message when known. A poll
   *  may go out as two messages (text, then card): `cardMessageId` is the
   *  card, and the `messageId` of every `card_answer` event for it.
   *  `conversationId` is the private conversation the message went into, when
   *  the channel reports it: a later reply there can be matched to this send. */
  {
      outcome: 'delivered';
      messageId?: string;
      cardMessageId?: string;
      conversationId?: string;
  } | {
      outcome: 'unreachable';
      /** 'app_not_installed': first contact is impossible because the user
       *  never installed this identity's app. 'blocked': the user blocked it. */
      code: 'no_binding' | 'user_not_found' | 'channel_error' | 'not_permitted' | 'app_not_installed' | 'blocked';
      message: string;
  };

  /**
   * Optional per-channel delivery capability. A channel plugin registers one via
   * `core.registerTargetedSendProvider?.(channelId, provider)` (feature-detect).
   * `target.principalId` is the canonical user id; `conversationRef` is the
   * kernel-cached per-user conversation reference when one exists (Teams:
   * channel_bindings row) — a provider that can materialize a 1:1 conversation
   * itself (proactive messaging) may ignore it.
   */
  /**
   * What a send provider DECLARES it implements (#2043). The kernel cannot see
   * whether a provider honoured an option: an older provider ignores an
   * argument it does not know and still answers `delivered` — through its
   * default bot. So the kernel sends as a named identity, with mentions or as a
   * poll only to a provider that declared the capability, and refuses
   * otherwise (`no_identity` for an identity it cannot guarantee,
   * `channel_error` for a poll). Absent = the provider implements none.
   */
  export interface SendProviderCapabilities {
      /** Honours `opts.asChannelKey`: posts as exactly that identity or returns
       *  `unreachable`, never as another one. */
      asChannelKey?: boolean;
      /** Turns `message.mentions` into platform mentions. */
      mentions?: boolean;
      /** Posts `message.poll` as a poll and refuses an invalid one. */
      poll?: boolean;
      /**
       * The channel marks EVERY message of these sends as AI-generated with its
       * own label (Teams: the `AIGeneratedContent` entity). The kernel then adds
       * no disclosure sentence to the text. Without it the kernel folds the
       * instance's disclosure line into the first message an agent posts as
       * itself into a conversation: the marking is there once, never twice.
       */
      aiLabel?: boolean;
      /** Renders question cards (#2089): which question kinds, how many
       *  questions on one card, and whether a posted card can be updated
       *  (`ConversationSendProvider.updateCard`). Absent = no cards; the kernel
       *  then refuses a card instead of handing it over. */
      card?: CardSupport;
      /** Sets a reaction as the named identity
       *  (`ConversationSendProvider.react`, spec 2043 §5.14). */
      reactions?: boolean;
  }

  export interface TargetedSendProvider {
      /** The `channel_bindings.channel_type` this provider serves (e.g. 'teams'). */
      channelType: string;
      /** Declared capabilities; see {@link SendProviderCapabilities}. */
      supports?: SendProviderCapabilities;
      sendToUser(target: {
          principalId: string;
          conversationRef?: unknown;
          userRef?: ChannelUserRef;
      }, message: TargetedMessage, opts?: TargetedSendOptions): Promise<TargetedDeliveryOutcome>;
  }

  // ──────────────────────────────────────────────────────────────────────
  // toSemanticAnswer.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * #332 Layer 1 — curate a tamper-evident consulted-agents projection from a
   * run-trace's `agentInvocations`. Extracted (gap-closure) so BOTH the
   * non-streaming `toSemanticAnswer` conversion (Teams et al.) AND the
   * streaming `done` event construction (web-ui) build the identical
   * harness-sourced array — one derivation, not a client-reimplemented one, so
   * the tamper-evidence property (empty when no sub-agent really ran) holds on
   * every channel.
   */
  export function deriveAgentsConsulted(runTrace: Pick<RunTracePayload, 'agentInvocations'> | undefined): AgentConsultation[] | undefined;

  export function toSemanticAnswer(r: ChatTurnResult, disclosure?: ApplyAiDisclosureContext): SemanticAnswer;

  // ──────────────────────────────────────────────────────────────────────
  // turnOrigin.ts
  // ──────────────────────────────────────────────────────────────────────

  /**
   * W5 memory-ACL — `TurnOrigin`: where a chat turn came from, and the memory
   * axes that follow from it (design: issue #870 §2, §5).
   *
   * Agent memory is isolated per AGENT today (`ScopedMemoryStore` over
   * `['core', 'orchestrator:<slug>:*']`) but not per CHAT CONTEXT: what an agent
   * learns in Teams team A lands in the agent-global tree and is quotable in team
   * B on the next turn. Closing that hole needs one thing the kernel does not have
   * yet — a typed statement of WHERE a turn came from, carried on the single
   * contract every channel adapter shares.
   *
   * `ChatAgent.chat(input)` is that contract. Teams, Telegram, the HTTP dev route
   * and the CLI all go through it, so `ChatTurnInput.origin` is the only place the
   * injection can live without becoming channel-specific. It is optional: an old
   * channel plugin that sends no `origin` resolves to the context-free axes, which
   * are byte-identical to today's behaviour. No flag day.
   *
   * `memoryAxesForOrigin` is the pure translation from that origin to the scope
   * patterns of §3. It decides NOTHING about enforcement — `effectiveMemoryScope`
   * intersects these axes with the static agent scope, and `ScopedMemoryStore`
   * remains the backstop that turns a mapping bug into a `MemoryScopeViolation`
   * rather than a leak. Keeping this function pure and synchronous is what makes
   * the security decision testable as a table instead of as an integration.
   *
   * **Fail-closed is the whole design.** Every path that cannot name a context
   * with confidence returns {@link CONTEXT_FREE_MEMORY_AXES} — row 1 of the §2
   * table, exactly what a turn does today. Note which direction that fails in:
   * context-free grants read/write on the agent-private tier and reaches NO
   * context tree, so an unrecognised turn can never see team A's notes. Guessing
   * a context would be the unsafe direction; refusing one is not.
   */

  /**
   * Where a turn came from, in the platform-agnostic terms the memory ACL needs.
   *
   * Built by the channel adapter from the platform-native event, immediately
   * beside the `sessionScope` it already builds — see §4 of the design for the
   * per-channel recipes (Teams: `parseSessionScope(sessionScope)` plus
   * `channelData.team?.id`; Telegram: `chat.type` decides personal vs.
   * conversation and never yields a container).
   */
  export interface TurnOrigin {
      /** Plugin-/Channel-Typ, z.B. 'teams' | 'telegram' | 'http' | 'api'. */
      readonly channelType: string;
      /** Conversation-Scope des Turns — bestehender #575-Typ. */
      readonly scope: ScopeId;
      /** Umgebender Container, wenn die Plattform einen liefert (Teams-Team, API-Mandant). */
      readonly container?: {
          readonly kind: 'team' | 'tenant';
          readonly id: string;
      };
      /**
       * Sprechende Person — bestehender #333-Typ.
       *
       * Carried for audit and for the promote action's actor, NOT for the axis
       * derivation: on a personal chat the scope's own `userId` is the authority on
       * whose tier this is, and deriving the user key from a second field would let
       * the two disagree. See {@link memoryAxesForOrigin}.
       */
      readonly principal?: Principal;
      /**
       * Is this a group conversation, as the PLATFORM reports it (#2043)? A
       * positive statement, not something to infer: a `conversation` scope is
       * also what a 1:1 on most channels looks like, and member count says
       * nothing (a two-person chat with a bot app is a group to Teams). Absent =
       * unknown, and consumers treat unknown as `direct`, the same rule as
       * `IncomingTurn.conversationType`. A facilitator answers a request to
       * start a moderation only where this says `group`.
       */
      readonly conversationType?: 'direct' | 'group';
      /**
       * The channel-native id of the conversation this turn came from, exactly
       * as the adapter uses it for conversation references, message
       * subscriptions (`isAllMessagesSubscribed`, `emitConversationMessage`) and
       * posts (#2043). STATED by the channel so that nobody has to take the
       * session scope apart: {@link scope} folds in adapter-specific parts (a
       * channel prefix, a bot key) that are not part of the id.
       *
       * Opaque to the kernel: never parsed, trimmed or re-cased. Where the
       * platform has one id per thread (a Teams channel:
       * `19:…@thread.tacv2;messageid=<root>`), that per-thread id is the
       * conversation. Absent = the adapter predates the field, and consumers
       * fall back to reading the scope.
       */
      readonly channelConversationId?: string;
      /**
       * The platform id of the message this turn answers (#2089), the same value
       * the channel puts into `ConversationMessageEvent.messageId` for it. Lets
       * the kernel tell which stored message a turn belongs to. Opaque. Absent =
       * the adapter does not state it, or the turn answers no single message.
       */
      readonly messageId?: string;
      /**
       * The platform id of the message this turn's message replies to or quotes,
       * when the platform states one (#2090, spec 2043 §5.3: a direct reply to a
       * reminder is bound to that reminder). The same value as
       * `ConversationMessageEvent.replyToMessageId`. Opaque. Absent = no reply,
       * or the adapter does not state it. Since channel-sdk 0.3.11.
       */
      readonly replyToMessageId?: string;
      /**
       * Who spoke, as the CHANNEL names them (#2043): the channel's user kind and
       * id and, when the platform gave one, the display name. The same person as
       * {@link principal}, in the channel's own terms. It reaches a tool as
       * `NativeToolCallContext.callerUserRef`, so an engine can name the person
       * who started something without a roster lookup.
       */
      readonly speaker?: {
          readonly kind: string;
          readonly id: string;
          readonly displayName?: string;
      };
  }

  // Only the `export`ed declarations above are part of the module.
  export {};
}
