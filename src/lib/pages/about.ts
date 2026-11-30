// The pages about the data rather than the devices: for agents, the method, the changelog and
// privacy.

import { WORKER_EVENT_DOCS } from '../../../worker/analytics.ts'
import { DAY_LIMIT, MINUTE_LIMIT } from '../../../worker/ratelimit.ts'
import { TOOLS } from '../../../worker/tools.ts'
import { COOKIE_DAYS, EVENT_DOCS, POSTHOG_HOST, STORAGE_DOCS } from '../analytics.ts'
import { APPEARANCE_STORAGE_DOC } from '../appearance.ts'
import type { Block, Doc } from '../doc.ts'
import { DATA, DEVICES, readingCount } from '../data.ts'
import { DATA_CREDIT, DATA_LICENSE, MAKER, SITE } from '../site.ts'

/** The MCP server's address. */
export const MCP_URL = `${SITE}/mcp`
const SKILL_BASE = '/skills/screens-guide'
const SKILL_ZIP = '/skills/screens-guide.zip'
const REPO = 'modaal-agent/screens-guide'

/** /agents' install steps for each channel (spec 002 §4.2), from each agent's documentation. */
const INSTALL_STEPS: Block[] = [
  { type: 'h2', text: 'Install' },
  {
    type: 'p',
    text: 'The Claude Code plugin installs the skill and the MCP server together. Elsewhere they install apart: the skill from the repository or the zip, the server from its URL.',
  },
  { type: 'h3', text: 'Claude Code' },
  {
    type: 'list',
    items: [
      `**The plugin**, the skill and the MCP server: \`/plugin marketplace add ${REPO}\`, then \`/plugin install screens-guide@screens-guide\`. On Claude Code 2.1.275 or later one line does both: \`/plugin install screens-guide --marketplace ${REPO}\`.`,
      '**Update** with `claude plugin marketplace update screens-guide`, then `claude plugin update screens-guide@screens-guide`; `/reload-plugins` applies it to a running session. Claude Code installs an update only when the plugin\'s version changed.',
      `**The MCP server alone**: \`claude mcp add --transport http screens-guide ${MCP_URL}\`.`,
      '**The skill alone**: put the zip\'s `screens-guide` folder in `~/.claude/skills/` for every project, or in a project\'s `.claude/skills/`. Claude Code picks it up without a restart.',
    ],
  },
  { type: 'h3', text: 'claude.ai' },
  {
    type: 'list',
    items: [
      `**The skill**: download [screens-guide.zip](${SKILL_ZIP}), open Customize, then Skills, click +, then Create skill, then Upload a skill, and choose the zip. Skills need code execution, which Settings turns on under Capabilities.`,
      `**The MCP server**: Customize, then Connectors, Add, Add custom connector, with the URL \`${MCP_URL}\`. The server needs no authentication.`,
    ],
  },
  { type: 'h3', text: 'The Claude API' },
  {
    type: 'p',
    text: `Upload the skill's files to \`POST https://api.anthropic.com/v1/skills\`, each as a \`files[]\` field named \`screens-guide/<path>\`, then name the returned \`skill_id\` in a Messages request's \`container.skills\`, beside the code execution tool. The steps are in Anthropic's [skills guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide).`,
  },
  { type: 'h3', text: 'Other agents' },
  {
    type: 'p',
    text: 'Codex, Cursor, GitHub Copilot and Gemini CLI read the same skill format. Each step below follows the agent\'s documentation as read on 2026-11-18.',
  },
  {
    type: 'list',
    items: [
      `**Any of them, with the cross-agent \`skills\` CLI**: \`npx skills add ${REPO} --skill screens-guide\` installs the skill into each agent it finds on the machine; \`-a <agent>\` names one, and \`-g\` installs it for the user instead of the project. \`npx skills add ${SITE}${SKILL_ZIP}\` installs it from the zip. ([docs](https://github.com/vercel-labs/skills))`,
      `**Codex**: skills load from \`.agents/skills/\` in the project and \`~/.agents/skills/\`. The server: \`codex mcp add screens-guide --url ${MCP_URL}\`. ([skills](https://learn.chatgpt.com/docs/build-skills), [MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli))`,
      `**Cursor**: skills load from \`.agents/skills/\` or \`.cursor/skills/\` in the project, and \`~/.cursor/skills/\`. The server: \`{"mcpServers": {"screens-guide": {"url": "${MCP_URL}"}}}\` in \`.cursor/mcp.json\` or \`~/.cursor/mcp.json\`. ([skills](https://cursor.com/docs/context/skills), [MCP](https://cursor.com/docs/context/mcp))`,
      `**GitHub Copilot**: \`gh skill install ${REPO} screens-guide\`, with GitHub CLI 2.90.0 or later; skills load from \`.github/skills/\` or \`.agents/skills/\` in the project, and \`~/.copilot/skills/\`. The server in Copilot CLI: \`copilot mcp add --transport http screens-guide ${MCP_URL}\`. ([skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills), [MCP](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers))`,
      `**Gemini CLI**: \`gemini skills install https://github.com/${REPO}.git --path skills/screens-guide\`. The server: \`gemini mcp add --transport http screens-guide ${MCP_URL}\`. ([skills](https://geminicli.com/docs/cli/skills/), [MCP](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md))`,
    ],
  },
]

/** The data files and text files the site serves, in the order /agents and llms.txt list them. */
export const FILES: { path: string; name: string; what: string }[] = [
  { path: '/data/v1/devices.json', name: 'devices.json', what: 'the whole dataset: every device and every reading' },
  { path: '/data/v1/devices/<id>.json', name: 'devices/<id>.json', what: "one device, with the dataset's version and the runs its readings name; for example /data/v1/devices/iphone-17.json" },
  { path: '/data/v1/devices.csv', name: 'devices.csv', what: 'one row per device, screen, orientation and runtime; nested fields joined with _, lists and `missing` as JSON text' },
  { path: '/data/v1/schema.json', name: 'schema.json', what: "the JSON Schema (draft 2020-12) of devices.json; a device file's `device` follows its `$defs/device`" },
  { path: '/data/v1/version.json', name: 'version.json', what: 'the dataset version, its date, and the counts of devices, runtimes and readings' },
  { path: '/llms.txt', name: 'llms.txt', what: 'an index of the site for language models' },
  { path: '/llms-full.txt', name: 'llms-full.txt', what: "every device's current reading as Markdown tables, and the guide" },
]

export function agentsDoc(): Doc {
  return {
    path: '/agents',
    title: 'screens.guide for coding agents',
    description: 'The MCP server, the agent skill and how to install them in each agent; the dataset as JSON, CSV and Markdown, its schema and license, and how to cite it.',
    h1: 'For coding agents',
    blocks: [
      {
        type: 'p',
        lede: true,
        text: `The site's numbers are a dataset first: ${DEVICES.length} devices and ${readingCount()} readings, version ${DATA.version} of ${DATA.updated}. Connect an agent to the MCP server, install the agent skill, fetch the files below, or fetch a Markdown copy of any page.`,
      },
      { type: 'h2', text: 'MCP server' },
      {
        type: 'p',
        text: `\`${MCP_URL}\` is a remote MCP server over Streamable HTTP, with no sign-in. Add it to Claude Code with \`claude mcp add --transport http screens-guide ${MCP_URL}\`, or give the URL to any MCP client. Its tools read the dataset and change nothing:`,
      },
      {
        type: 'table',
        head: ['Tool', 'What it does'],
        rows: TOOLS.map((t) => ({ cells: [`\`${t.name}\``, t.title] })),
      },
      {
        type: 'list',
        items: [
          "Lengths are in the device's unit and positions in window coordinates, as in the files. `check_layout` takes frames in the same coordinates and reports each one that reaches outside the window, into an inset, past a rounded corner, under the status bar or the app's top or bottom bar, across a fold or into a reserved region, with the numbers.",
          `Every result starts with \`dataset\`: the dataset's version, its date, and \`attribution\`, which names ${MAKER.name} as the data's maker and gives the credit to quote when you reuse the numbers: "${DATA_CREDIT}".`,
          `Each client address may send ${MINUTE_LIMIT} requests a minute and ${DAY_LIMIT.toLocaleString('en-US')} a UTC day. A request over either limit gets HTTP 429 with \`Retry-After\`, the seconds until the limit resets.`,
          "The server answers each request with one JSON response and opens no event stream. Its answer to `initialize` carries an `MCP-Session-Id` header, which a client sends back so the usage events count its calls as one session. The server stores nothing about a session and serves a request without the header.",
        ],
      },
      { type: 'h2', text: 'Agent skill' },
      {
        type: 'p',
        text: `The \`screens-guide\` skill tells an agent where to read the numbers, which layout rules the measurements support, with their numbers, and how to review a screen against a device. It carries a snapshot of each device's current readings, [references/devices.md](${SKILL_BASE}/references/devices.md), for an agent without network access. Read it at [${SKILL_BASE}/SKILL.md](${SKILL_BASE}/SKILL.md), or download the folder as [screens-guide.zip](${SKILL_ZIP}).`,
      },
      ...INSTALL_STEPS,
      { type: 'h2', text: 'Files' },
      {
        type: 'table',
        head: ['URL', 'What'],
        rows: FILES.map((f) => ({ cells: [f.path.includes('<') ? `\`${f.path}\`` : `[\`${f.path}\`](${f.path})`, f.what] })),
      },
      {
        type: 'p',
        text: 'Every page has a Markdown copy at its path plus `.md`: [/devices/iphone-17.md](/devices/iphone-17.md) for [/devices/iphone-17](/devices/iphone-17), and [/index.md](/index.md) for the home page. A request for the page itself with `Accept: text/markdown` gets the copy, and the HTML names it in a `Link` header. The files and the copies allow requests from any origin.',
      },
      { type: 'h2', text: 'Reading the data' },
      {
        type: 'list',
        items: [
          "One reading per device, runtime build, screen and rotation. A device's `current` names the build to show first: the newest release build with a reading in each screen and rotation.",
          "Lengths are in the device's `unit`: points on iOS, dp on Android. Positions are window coordinates from the top left, already rotated for the reading's orientation.",
          "A value no run measured is `null`, and the reading's `missing` gives the reason for that field. Never fill it from another device.",
          'A reading on a beta build has `runtime.prerelease` true; its values can change by the release.',
          '`cornerRadii` has two sets, `profile` and `measured`, each with its `source`. On the iPads on iOS 27.2 and 27.3 they differ.',
        ],
      },
      { type: 'h2', text: 'License and citation' },
      {
        type: 'p',
        text: `The dataset is licensed under [Creative Commons Attribution 4.0](${DATA_LICENSE}): copy, change and redistribute it, commercially too, with credit. Credit it as "${DATA_CREDIT}" with a link to [${SITE}](${SITE}), and name the version you used, ${DATA.version}. The code and pages are MIT-licensed.`,
      },
    ],
  }
}

const FIELDS: [string, string, string][] = [
  ['Window', 'UIWindow.bounds, read by a probe app', 'the window size of a Compose probe, from the display pixels and density (wm size, wm density)'],
  ['Pixels', 'the window times the screen scale (UIScreen.scale), equal to the display profile', 'wm size, rotated to the reading'],
  ['Safe-area insets', 'UIWindow.safeAreaInsets', 'WindowInsets.safeDrawing; WindowInsets.systemBars and displayCutout apart'],
  ['Corner radii, display profile', "the simulator's device profile, capabilities.plist", "dumpsys display, the display's RoundedCorner entries"],
  ['Corner radii, measured', "SwiftUI's concentricCornerRadii of a view that fills the window; on iOS 18.6 the corners of the view behind a full-screen sheet", 'not read'],
  ['Size classes', "the trait collection's horizontal and vertical size classes", 'currentWindowAdaptiveInfo and currentWindowAdaptiveInfoV2'],
  ['Status bar', 'UIWindowScene.statusBarManager: statusBarFrame and isStatusBarHidden', 'dumpsys window, the statusBars inset source'],
  ['Navigation bar', "a UINavigationBar's frame in the window, with an inline and with a large title", "Material 3's TopAppBar inside the safe area"],
  ['Tab bar', "a UITabBarController's tab bar; the capsule is the depth-0 view whose class ends in PlatterView", "Material 3's NavigationBar, edge to edge"],
  ['Content margin', "SwiftUI's contentMargins(for: .container)", 'not read'],
  ['Reserved regions', 'UIView.reservedRegions(kind: .occlusion), active and inactive', "dumpsys display, the cutout's bounding rectangle"],
  ['Fold', "the .division reserved region and the hinge's status", "WindowInfoTracker's FoldingFeature"],
]

export function methodDoc(): Doc {
  const runs = Object.entries(DATA.runs).sort(([, a], [, b]) => a.date.localeCompare(b.date))
  return {
    path: '/method',
    title: 'How each value is read',
    description: 'The runs behind the dataset, and the API or command that reads each value on iOS and Android.',
    h1: 'How each value is read',
    blocks: [
      {
        type: 'p',
        lede: true,
        text: 'Every value comes from a probe app or a command run on an Xcode simulator or an Android emulator. Nothing is copied from a specification sheet. The probe apps are not published; the table names the API or command behind each value, so it can be read again with your own code.',
      },
      { type: 'h2', text: 'Fields' },
      { type: 'table', head: ['Field', 'iOS', 'Android'], rows: FIELDS.map((cells) => ({ cells })) },
      { type: 'h2', text: 'Runs' },
      {
        type: 'p',
        text: "A reading's `measured.runs` names the runs its values come from. Two runs that read the same value on the same build must agree within 0.01, or the export stops.",
      },
      {
        type: 'table',
        head: ['Run', 'Date', 'On', 'What it reads'],
        rows: runs.map(([id, run]) => ({ cells: [`\`${id}\``, run.date, run.on, run.what] })),
      },
      { type: 'h2', text: 'What no run measured' },
      {
        type: 'list',
        items: [
          'Keyboard heights.',
          'Display Zoom on iPhone, and iPad Split View and Stage Manager windows.',
          'Android at a font scale other than the default.',
          'The corner radii of the Pixel Fold and the small Android phone, whose emulators report none, and of the Pixel Tablet.',
          'Landscape on the devices whose pages show portrait only.',
          'Physical size, weight and pixel density per inch: spec sheets publish them, and no run reads them.',
        ],
      },
    ],
  }
}

export function privacyDoc(): Doc {
  return {
    path: '/privacy',
    title: 'Privacy',
    description: "What screens.guide collects: usage events in PostHog's EU region, a cookie only if you allow it, the MCP server's daily request count, and the requests Cloudflare logs.",
    h1: 'Privacy',
    blocks: [
      {
        type: 'p',
        text: "screens.guide sets PostHog's cookie only if you allow it, in the banner at the bottom of the page. Until you choose, it sets no cookie and writes nothing to your browser's local or session storage, except the appearance you pick at the bottom of a page. Either choice sets one cookie that records it. Its pages load scripts and styles from screens.guide only.",
      },
      { type: 'h2', text: 'Usage events' },
      {
        type: 'p',
        text: `The pages send the events below to [PostHog](https://posthog.com), which stores them in its EU region (\`${POSTHOG_HOST}\`), only from screens.guide itself. Until you allow the cookie, they are sent in PostHog's cookieless mode: PostHog's servers compute a hash in place of a visitor id, and nothing is stored in your browser. Once you allow it, each event carries the random browser and session ids of PostHog's cookie, so PostHog can link your visits. No event carries text you type.`,
      },
      {
        type: 'table',
        head: ['Event', 'Sent when', 'Carries'],
        rows: Object.entries(EVENT_DOCS).map(([name, e]) => ({ cells: [`\`${name}\``, e.when, e.properties] })),
      },
      {
        type: 'p',
        text: "With each event, PostHog's library adds the page's address and the referring page, the browser's user agent, name and version, the operating system, the device type, the screen and window sizes, the language and the time zone. PostHog's servers receive each request's IP address; [PostHog's privacy policy](https://posthog.com/privacy) covers what they keep. The site's code that sends the events is `src/lib/analytics.ts` in the [source](https://github.com/modaal-agent/screens-guide).",
      },
      { type: 'h2', text: 'Cookies and storage', id: 'cookies' },
      {
        type: 'p',
        text: `The site sets the entries below and no others. PostHog's library sets the first three, on screens.guide only. After ${COOKIE_DAYS} days both cookies expire and the banner asks again. To change your choice, use the Cookies button at the bottom of any page: "No cookie" deletes PostHog's cookie and its storage entries. The last entry keeps the appearance you pick at the bottom of a page; picking Auto deletes it.`,
      },
      {
        type: 'table',
        head: ['Name', 'Kind', 'Set when', 'Holds'],
        rows: [...STORAGE_DOCS, APPEARANCE_STORAGE_DOC].map((e) => ({ cells: [`\`${e.name}\``, e.kind, e.when, e.holds] })),
      },
      { type: 'h2', text: 'Events from the server' },
      {
        type: 'p',
        text: "The server that answers the MCP server's address `/mcp`, the pages and the data files sends the events below to the same PostHog project, only for requests to screens.guide itself. It sends them from Cloudflare, so PostHog receives Cloudflare's address and not yours, and each event asks PostHog to skip its location lookup. No event creates a person profile. No event carries your IP address, the frames you send to `check_layout`, or other text you send apart from your client's name and version; a path is recorded only for a page or file that exists. The code is `worker/analytics.ts`.",
      },
      {
        type: 'p',
        text: "The MCP server answers `initialize` with an `MCP-Session-Id` header. It holds a random session id, and the client name, client version and protocol version from that `initialize`, encoded as text anyone can read. Your client sends it back with each later request, and the `$mcp_` events of those requests carry the session id, so PostHog can link one session's calls. The server stores nothing about the session, and nothing links two sessions. Every other event, and an `$mcp_` event from a request without the header, has a new random id, so PostHog cannot link it to another request. The `$mcp_` events are PostHog's MCP analytics events, sent with PostHog's `@posthog/mcp` library.",
      },
      {
        type: 'table',
        head: ['Event', 'Sent when', 'Carries'],
        rows: Object.entries(WORKER_EVENT_DOCS).map(([name, e]) => ({ cells: [`\`${name}\``, e.when, e.properties] })),
      },
      {
        type: 'p',
        text: `To keep the MCP server's limit of ${DAY_LIMIT.toLocaleString('en-US')} requests a UTC day per address, a Cloudflare Durable Object named by the SHA-256 hash of your IP address stores the current UTC date and the number of requests from that address on it. The first request on a new date replaces both. The address itself is not stored. Cloudflare's rate limiting counts the limit of ${MINUTE_LIMIT} a minute, keyed by the address. The code is \`worker/ratelimit.ts\`.`,
      },
      { type: 'h2', text: 'Hosting' },
      {
        type: 'p',
        text: "Cloudflare serves the site and keeps its own logs of the requests it serves, under [Cloudflare's privacy policy](https://www.cloudflare.com/privacypolicy/). For each request to `/mcp`, a page, a data file, `llms.txt`, a Markdown copy or the skill's files, the site's Cloudflare account also keeps a log entry for at most 7 days, in [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/). It holds the request's method and URL, and the details of the request and response Cloudflare adds to such logs.",
      },
    ],
  }
}

/**
 * data/CHANGELOG.md as blocks: `## ` headings, `- ` lists and paragraphs, each wrapped over lines.
 * Its first line, `# Dataset changelog`, is the page's heading.
 */
export function changelogBlocks(markdown: string): Block[] {
  const blocks: Block[] = []
  for (const chunk of markdown.split(/\n\s*\n/)) {
    const text = chunk.trim()
    if (!text || text.startsWith('# ')) continue
    if (text.startsWith('## ')) blocks.push({ type: 'h2', text: text.slice(3) })
    else if (text.startsWith('- ')) {
      blocks.push({ type: 'list', items: text.split(/\n- /).map((i) => i.replace(/^- /, '').replace(/\s*\n\s*/g, ' ')) })
    } else blocks.push({ type: 'p', text: text.replace(/\s*\n\s*/g, ' ') })
  }
  return blocks
}

export function changelogDoc(markdown: string): Doc {
  return {
    path: '/changelog',
    title: 'Dataset changelog',
    description: 'Each version of the dataset: the devices and runtimes it added and the values it corrected.',
    h1: 'Dataset changelog',
    blocks: changelogBlocks(markdown),
  }
}
