import { Tabs, TabsContent, TabsList, TabsTrigger } from '@bonyad/ui/tabs'

import {
  ADMIN_MCP_SERVER_NAME,
  ADMIN_MCP_TOKEN_PLACEHOLDER,
} from '../../constants'
import { absoluteMcpUrl } from '../../format'
import { CopyButton } from '../CopyButton/CopyButton'

interface ClientSnippet {
  id: string
  label: string
  hint: string
  code: string
}

function buildSnippets(url: string): ClientSnippet[] {
  const token = ADMIN_MCP_TOKEN_PLACEHOLDER
  return [
    {
      id: 'claude-code',
      label: 'Claude Code',
      hint: 'این فرمان را در ترمینال اجرا کنید.',
      code: `claude mcp add --transport http ${ADMIN_MCP_SERVER_NAME} ${url} --header "Authorization: Bearer ${token}"`,
    },
    {
      id: 'codex',
      label: 'Codex',
      hint: 'Codex توکن را از یک متغیر محیطی می‌خواند؛ آن را در پروفایل شل خود نگه دارید.',
      code: [
        `export HANICHI_ADMIN_MCP_TOKEN="${token}"`,
        `codex mcp add ${ADMIN_MCP_SERVER_NAME} --url ${url} --bearer-token-env-var HANICHI_ADMIN_MCP_TOKEN`,
      ].join('\n'),
    },
    {
      id: 'json',
      label: 'Antigravity / Cursor',
      hint: 'این بخش را به فایل پیکربندی MCP اضافه کنید (در Antigravity به‌جای url از serverUrl استفاده کنید).',
      code: JSON.stringify(
        {
          mcpServers: {
            [ADMIN_MCP_SERVER_NAME]: {
              url,
              headers: { Authorization: `Bearer ${token}` },
            },
          },
        },
        null,
        2,
      ),
    },
  ]
}

/** Ready-to-copy client configs for the Admin MCP server, with a token placeholder (never a secret). */
export function McpClientSetup({ mcpUrl }: { mcpUrl: string }) {
  const snippets = buildSnippets(absoluteMcpUrl(mcpUrl))

  return (
    <Tabs defaultValue="claude-code" className="flex flex-col gap-3">
      <TabsList>
        {snippets.map((snippet) => (
          <TabsTrigger key={snippet.id} value={snippet.id}>
            {snippet.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {snippets.map((snippet) => (
        <TabsContent
          key={snippet.id}
          value={snippet.id}
          className="flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{snippet.hint}</p>
            <CopyButton text={snippet.code} />
          </div>
          <pre
            dir="ltr"
            className="overflow-x-auto rounded-lg border border-border bg-muted p-3 text-start font-mono text-xs whitespace-pre text-foreground"
          >
            {snippet.code}
          </pre>
        </TabsContent>
      ))}
      <p className="text-xs text-muted-foreground">
        به‌جای <code dir="ltr">{ADMIN_MCP_TOKEN_PLACEHOLDER}</code> توکنی را قرار
        دهید که هنگام ساخت فقط یک بار نمایش داده شد.
      </p>
    </Tabs>
  )
}
