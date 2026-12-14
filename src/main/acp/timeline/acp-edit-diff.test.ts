import { expect, it } from 'vitest'
import { isAdmissibleAgentJournalItemBody } from '../../../shared/agent-session/journal/agent-session-journal-schemas'
import { structuredAgentSessionToolCallBlock } from '../../../shared/agent-session/view/messages/structured-agent-session-tool-call-block'
import { nativeChatToolRunClauses } from '../../../shared/native-chat/tools/native-chat-tool-run-sentence'
import { ANTIGRAVITY_ACP_DIALECT } from '../acp-dialects/antigravity-dialect'
import { AcpItemOwnership } from './acp-item-ownership'
import { AcpToolTimeline } from './acp-tool-timeline'

it('counts one edit per ACP call while retaining its diff, even for repeated writes to the same file', () => {
  const timeline = new AcpToolTimeline(new AcpItemOwnership())
  const calls = ['edit_file', 'write_file'].flatMap((title, index) =>
    timeline
      .translate(
        {
          toolCallId: `agy:${index}`,
          title,
          status: 'completed',
          rawInput: { Path: 'notes.md' },
          content: [{ type: 'diff', path: 'notes.md', oldText: 'old', newText: 'new' }]
        },
        ANTIGRAVITY_ACP_DIALECT,
        {}
      )
      .flatMap((event) => {
        if (!('item' in event && 'body' in event)) {
          return []
        }
        const { body } = event
        expect(isAdmissibleAgentJournalItemBody(body)).toBe(true)
        return body.kind === 'tool-call' || body.kind === 'diff'
          ? [structuredAgentSessionToolCallBlock(body, event.item)]
          : []
      })
  )
  expect(calls.map((call) => call.name)).toEqual(['edit_file', 'Diff', 'write_file', 'Diff'])
  expect(nativeChatToolRunClauses(calls)).toEqual([{ category: 'fileChange', count: 2 }])
  expect(nativeChatToolRunClauses([...calls].reverse())).toEqual([
    { category: 'fileChange', count: 2 }
  ])
  expect(nativeChatToolRunClauses(calls.slice(1, 3))).toEqual([
    { category: 'fileChange', count: 2 }
  ])
})
