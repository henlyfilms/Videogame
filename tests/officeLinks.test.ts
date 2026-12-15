import { expect, it } from 'vitest';
import { chatLink, defaultTemplate } from '../src/office/Inspector';
const agent = { id: 'a/b', sessionId: 's?#', projectPath: '/My Project', provider: 'codex' as const };
it('encodes every substituted value', () => {
  expect(chatLink(defaultTemplate, agent)).toBe('http://localhost:3000/chat/a%2Fb');
  expect(chatLink('https://chat.test/{provider}/{sessionId}?project={project}', agent)).toBe('https://chat.test/codex/s%3F%23?project=%2FMy%20Project');
});
it.each(['javascript:alert(1)', 'file:///tmp/chat', '/chat', ''])('rejects unsupported template %s', value => expect(chatLink(value, agent)).toBeNull());
