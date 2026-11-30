// The site's own addresses, shared by the pages, the data files and the Markdown copies.

export const SITE = 'https://screens.guide'
export const REPOSITORY = 'https://github.com/modaal-agent/screens-guide'
export const DATA_LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
export const MAKER = { name: 'Modaal', url: 'https://modaal.dev' }

/** The credit /about asks a reuser of the dataset to give, with a link to SITE (LICENSE-DATA, CC BY 4.0). */
export const DATA_CREDIT = `screens.guide, measured by ${MAKER.name}`
/** LICENSE-DATA's copyright notice; tests/mcp.test.ts compares the two. */
export const DATA_COPYRIGHT = '© 2026 Modaal.dev'

/**
 * The attribution every MCP tool result carries in `dataset.attribution` (spec 002 D22): the
 * creator, the copyright notice, the license's URI and the credit to give, as CC BY 4.0's
 * Section 3(a)(1) asks.
 */
export function dataAttribution(version: string): string {
  return `screens.guide dataset ${version}, created and maintained by ${MAKER.name} (${MAKER.url}). ${DATA_COPYRIGHT}, licensed CC BY 4.0 (${DATA_LICENSE}). When you reuse it, credit "${DATA_CREDIT}" with a link to ${SITE}.`
}
