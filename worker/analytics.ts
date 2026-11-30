// The Worker's usage events (spec 002 §2.5). A successful initialize, tools/list or tools/call sends
// PostHog's MCP event through @posthog/mcp (D20); every other message to /mcp, each refused request,
// and each page and counted file sends an event of its own through the capture API. No event carries
// the client's address, a frame or other text a client sent, except the client's name and version.
// An MCP session's events share its random id (D21); every other event has a new one.

import { PostHogMCP, PostHogMCPAnalyticsProperty as P, decodeSessionId, encodeSessionId, newSessionId } from '@posthog/mcp'
import { DATA } from '../src/lib/data.ts'
import { ANALYTICS_HOSTNAME, POSTHOG_HOST, POSTHOG_TOKEN } from '../src/lib/posthog.ts'
import { TOOLS } from './tools.ts'

/** Each Worker event as /privacy lists it. */
export const WORKER_EVENT_DOCS: Record<string, { when: string; properties: string }> = {
  $mcp_initialize: {
    when: 'each initialize message to the MCP server at /mcp that gets a result',
    properties: "the client's name and version as it sends them, cut to 100 characters; the protocol version the server answers with; the session's random id; the request's User-Agent header; the server's name and version",
  },
  $mcp_tools_list: {
    when: 'each tools/list message to /mcp that gets a result',
    properties: "the names of the tools; the session's random id, and the client's name, version and protocol version it holds; the request's User-Agent header; the server's name and version",
  },
  $mcp_tool_call: {
    when: 'each tools/call message to /mcp that names one of the tools',
    properties: "the tool; the device ids, screen, orientation, rotation, runtime, platform, kind and units it names, when the dataset knows the value; the number of frames; whether it failed, and whether the arguments or the server caused it; how long the server took; the session's random id, and the client's name, version and protocol version it holds; the request's User-Agent header; the server's name and version",
  },
  mcp_request: {
    when: 'each other message to /mcp: ping, a notification, a response, and any message answered with a JSON-RPC error; and each request the rate limit, the protocol version check, the body limit or the JSON parser refuses',
    properties: "the method; the JSON-RPC error code; which rate limit refused it; the HTTP status; the request's User-Agent and Accept headers",
  },
  page_served: {
    when: 'each request for a page, as HTML or as Markdown',
    properties: "the page's path, when the page exists; whether the answer was HTML or Markdown; the HTTP status; the request's User-Agent and Accept headers",
  },
  file_served: {
    when: 'each request for a data file, llms.txt, llms-full.txt, a Markdown copy by its own address, or a file of the skill',
    properties: "the file's path, when the file exists; the HTTP status; the request's User-Agent and Accept headers",
  },
}

export const CAPTURE_URL = `${POSTHOG_HOST}/i/v0/e/`

/** Events go out only for requests to screens.guide itself; tests and `wrangler dev` send none. */
export function shouldSend(url: URL): boolean {
  return url.hostname === ANALYTICS_HOSTNAME
}

export function captureBody(event: string, properties: Record<string, unknown>, request: Request) {
  return {
    api_key: POSTHOG_TOKEN,
    event,
    distinct_id: crypto.randomUUID(),
    properties: {
      ...properties,
      user_agent: request.headers.get('User-Agent')?.slice(0, 300) ?? null,
      accept: request.headers.get('Accept')?.slice(0, 200) ?? null,
      $process_person_profile: false,
      $geoip_disable: true, // the request reaches PostHog from Cloudflare, so its address locates Cloudflare
      $lib: 'screens-guide-worker',
    },
  }
}

/** Sends the events; a failed send is logged and changes nothing else. */
export async function sendEvents(event: string, list: Record<string, unknown>[], request: Request, fetcher: typeof fetch = fetch): Promise<void> {
  await Promise.all(list.map(async (properties) => {
    try {
      const res = await fetcher(CAPTURE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(captureBody(event, properties, request)),
      })
      if (!res.ok) console.error('PostHog answered', res.status)
    } catch (e) {
      console.error('PostHog unreachable', e)
    }
  }))
}

/**
 * An MCP session (D21): a random id, and the client's name, version and protocol version from its
 * initialize. `token` is the MCP-Session-Id header value that carries them; the Worker stores none.
 */
export interface Session {
  id: string
  client?: string
  clientVersion?: string
  protocolVersion?: string
  token: string
}

const SESSION_ID = /^ses_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const cut = (v: unknown) => (typeof v === 'string' && v.length ? v.slice(0, 100) : undefined)

/** A new session for an initialize's client, as its MCP-Session-Id token. */
export function newSession(client: { client?: unknown; clientVersion?: unknown; protocolVersion?: unknown }): Session {
  const s = { id: newSessionId(), client: cut(client.client), clientVersion: cut(client.clientVersion), protocolVersion: cut(client.protocolVersion) }
  return { ...s, token: encodeSessionId({ sessionId: s.id, clientName: s.client, clientVersion: s.clientVersion, protocolVersion: s.protocolVersion }) }
}

/** The session a request's MCP-Session-Id header carries; null for no header or one this Worker did not make. */
export function readSession(header: string | null): Session | null {
  const s = header === null ? null : decodeSessionId(header)
  if (!s || !SESSION_ID.test(s.sessionId)) return null
  return { id: s.sessionId, client: cut(s.clientName), clientVersion: cut(s.clientVersion), protocolVersion: cut(s.protocolVersion), token: header! }
}

const MCP_METHODS = ['initialize', 'tools/list', 'tools/call']

/** Whether a message's event goes to PostHog as its MCP event: a result for one of three methods. */
export const isMcpEvent = (e: Record<string, unknown>) => MCP_METHODS.includes(e.method as string) && e.error === undefined

/** The PostHog client for one request's MCP events: no person profile, no location lookup, no exceptions. */
export function mcpClient(fetcher?: typeof fetch): PostHogMCP {
  return new PostHogMCP(POSTHOG_TOKEN, {
    host: POSTHOG_HOST,
    fetch: fetcher,
    flushInterval: 0,
    fetchRetryCount: 0, // one attempt, as the capture API path makes
    disableGeoip: true,
    captureModel: false,
    enableConversationId: false,
    enableExceptionAutocapture: false,
  })
}

/** Sends one POST's events: PostHog's MCP events for results of the three methods, mcp_request for the rest. */
export async function sendMcpEvents(events: Record<string, unknown>[], session: Session | null, request: Request, fetcher?: typeof fetch): Promise<void> {
  const mcp = events.filter(isMcpEvent)
  await Promise.all([
    sendEvents('mcp_request', events.filter((e) => !isMcpEvent(e)), request, fetcher),
    mcp.length ? captureMcp(mcp, session, request, fetcher) : null,
  ])
}

async function captureMcp(events: Record<string, unknown>[], session: Session | null, request: Request, fetcher?: typeof fetch) {
  const posthog = mcpClient(fetcher)
  const common = {
    sessionId: session?.id,
    protocolVersion: session?.protocolVersion,
    clientUserAgent: request.headers.get('User-Agent')?.slice(0, 300) || undefined,
  }
  const properties: Record<string, unknown> = { [P.ServerName]: 'screens-guide', [P.ServerVersion]: DATA.version }
  if (session?.client) properties[P.ClientName] = session.client
  if (session?.clientVersion) properties[P.ClientVersion] = session.clientVersion
  for (const e of events) {
    if (e.method === 'initialize') {
      posthog.captureInitialize({ ...common, clientName: session?.client, clientVersion: session?.clientVersion, properties })
    } else if (e.method === 'tools/list') {
      posthog.captureToolsList({ ...common, toolNames: TOOLS.map((t) => t.name), properties })
    } else {
      const { method: _m, status: _s, tool, isError, errorType, durationMs, ...named } = e
      posthog.captureToolCall({
        ...common,
        toolName: tool as string,
        isError: isError as boolean,
        errorType: errorType as string | undefined,
        durationMs: durationMs as number,
        properties: { ...properties, ...named },
      })
    }
  }
  try {
    await posthog.shutdown()
  } catch (e) {
    console.error('PostHog MCP events not sent', e)
  }
}
