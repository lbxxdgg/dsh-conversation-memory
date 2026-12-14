/**
 * Browser half of session-memory.
 *
 * The Host stores a text-only copy of the recalled old conversation in the
 * durable memory context source. This decoration renders that copy above the
 * first user message, so scrolling up in the new conversation shows the old
 * conversation. The copied messages are display-only and never enter the
 * model request; the model still receives only the summary content.
 */

window.__ModuleLoader__.load({
  id: 'dsh-conversation-memory',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'sessionMemory'

    const zh = {
      'kicker': '上次对话',
      'note': '以下内容来自旧会话，仅供回看；模型本轮仍只读取摘要，不会重复发送这些原文。',
      'expand': '展开',
      'collapse': '收起',
      'user': '你',
      'assistant': '助手',
      'omitted': '更早的 {count} 条消息未展示',
      'count': '{count} 条消息',
    }
    const en = {
      'kicker': 'Earlier conversation',
      'note': 'This copy is for reading only. The model still receives only the summary, not these messages again.',
      'expand': 'Show',
      'collapse': 'Hide',
      'user': 'You',
      'assistant': 'Assistant',
      'omitted': '{count} older messages are hidden',
      'count': '{count} messages',
    }

    const CSS = `
      .dsm-root {
        align-self: stretch;
        box-sizing: border-box;
        width: 100%;
        margin: 4px 0 2px;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        line-height: 1.55;
      }
      .dsm-card {
        overflow: hidden;
        border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 14px;
        background: var(--dsw-alias-bg-layer-1);
      }
      .dsm-head {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 14px;
        border-bottom: 1px solid var(--dsw-alias-border-l1);
      }
      .dsm-headText {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .dsm-kicker {
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.02em;
      }
      .dsm-title {
        overflow: hidden;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsm-note {
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
      }
      .dsm-toggle {
        flex: none;
        padding: 2px 10px;
        border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 999px;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        cursor: pointer;
        font: inherit;
        font-size: 12px;
      }
      .dsm-toggle:hover {
        border-color: var(--dsw-alias-border-l2);
        color: var(--dsw-alias-label-primary);
      }
      .dsm-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 12px 14px 14px;
      }
      .dsm-sessionTitle {
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        font-weight: 600;
      }
      .dsm-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 8px;
      }
      .dsm-message {
        display: flex;
        flex-direction: column;
        gap: 3px;
        max-width: min(86%, 680px);
        min-width: 0;
      }
      .dsm-messageUser {
        align-self: flex-end;
        align-items: flex-end;
      }
      .dsm-messageAssistant {
        align-self: flex-start;
      }
      .dsm-role {
        color: var(--dsw-alias-label-secondary);
        font-size: 10px;
      }
      .dsm-bubble {
        overflow-wrap: anywhere;
        padding: 8px 12px;
        border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-2);
        white-space: pre-wrap;
      }
      .dsm-messageAssistant .dsm-bubble {
        padding-right: 0;
        padding-left: 0;
        border-color: transparent;
        background: transparent;
      }
      .dsm-omitted {
        margin-top: 8px;
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
      }
    `

    const memoryBySnapshot = new WeakMap()

    function sourceKey(source) {
      return source !== null && typeof source === 'object'
        && typeof source.rpcId === 'string' && source.rpcId !== ''
        ? source.rpcId
        : null
    }

    function firstUserMemory(snapshot, source) {
      const key = sourceKey(source)
      if (key === null) return null
      const cached = memoryBySnapshot.get(snapshot)
      if (cached !== undefined) {
        return cached.firstRpc === key ? cached.memory : null
      }
      const nodes = snapshot.nodes.values()
      let firstUser
      let memory
      for (const node of nodes) {
        if (node.kind === 'user') {
          if (firstUser === undefined || node.anchorSeq < firstUser.anchorSeq) firstUser = node
        } else if (node.kind === 'context'
          && node.data?.source?.generator === 'session-memory'
          && (memory === undefined || node.anchorSeq < memory.anchorSeq)) {
          memory = node
        }
      }
      const result = {
        firstRpc: firstUser === undefined ? null : sourceKey(firstUser.data.source),
        memory: memory === undefined ? null : memory.data.source,
      }
      memoryBySnapshot.set(snapshot, result)
      return result.firstRpc === key ? result.memory : null
    }

    function MessageRow({ message, t }) {
      const user = message.role === 'user'
      return h('div', {
        className: `dsm-message ${user ? 'dsm-messageUser' : 'dsm-messageAssistant'}`,
      }, [
        h('div', { key: 'role', className: 'dsm-role' }, t(user ? 'user' : 'assistant')),
        h('div', { key: 'text', className: 'dsm-bubble' }, message.text),
      ])
    }

    function SessionBlock({ reference, t }) {
      const history = Array.isArray(reference.history) ? reference.history : []
      if (history.length === 0) return null
      return h('section', { className: 'dsm-session' }, [
        h('div', { key: 'title', className: 'dsm-sessionTitle' }, reference.label ?? ''),
        reference.historyOmitted > 0 && h('div', {
          key: 'omitted', className: 'dsm-omitted',
        }, t('omitted', { count: String(reference.historyOmitted) })),
        h('div', { key: 'list', className: 'dsm-list' },
          history.map((message, index) => h(MessageRow, { key: index, message, t }))),
      ])
    }

    function MemoryHistory({ source, useChat, t }) {
      // Chat nodes publish a new snapshot; WeakMap memoization keeps the scan
      // once per snapshot instead of once per rendered user message.
      const [open, setOpen] = React.useState(true)
      const memory = useChat(snapshot => firstUserMemory(snapshot, source))
      if (memory === null) return null
      const references = Array.isArray(memory.references) ? memory.references : []
      const visible = references.filter(reference => Array.isArray(reference.history) && reference.history.length > 0)
      if (visible.length === 0) return null
      const title = visible.map(reference => reference.label).filter(Boolean).join('、')
      const count = visible.reduce((total, reference) => total + reference.history.length, 0)
      return h('div', { className: 'dsm-root', 'data-session-memory-history': true }, [
        h('style', { key: 'style' }, CSS),
        h('div', { key: 'card', className: 'dsm-card' }, [
          h('div', { key: 'head', className: 'dsm-head' }, [
            h('div', { key: 'text', className: 'dsm-headText' }, [
              h('div', { key: 'kicker', className: 'dsm-kicker' }, t('kicker')),
              h('div', { key: 'title', className: 'dsm-title' }, title),
              h('div', { key: 'note', className: 'dsm-note' },
                `${t('count', { count: String(count) })} · ${t('note')}`),
            ]),
            h('button', {
              key: 'toggle',
              type: 'button',
              className: 'dsm-toggle',
              'aria-expanded': open,
              onClick: () => setOpen(value => !value),
            }, t(open ? 'collapse' : 'expand')),
          ]),
          open && h('div', { key: 'body', className: 'dsm-body' },
            visible.map((reference, index) => h(SessionBlock, {
              key: `${reference.sessionId ?? 'session'}:${index}`,
              reference,
              t,
            }))),
        ]),
      ])
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-memory.dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('conversation.chat.user.before', () => ctx.slots.register({
          name: 'conversation.chat.user.before',
          select: owner => owner.kind === 'user' && owner.source?.sessionMemory === true ? owner.source : null,
        }, props => h(MemoryHistory, {
          ...props,
          source: props.matched ?? props.source,
          t,
        })))
      },
    }
  },
})
