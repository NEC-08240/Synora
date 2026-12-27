// Lessons store the practice starter only inside ContentBody (renderLessonBody in backend/content/*.js).
// This recovers { language, code } from the "Starter code:" fence so the workspace can seed the editor.
const STARTER_BLOCK = /Starter code:\n\n```(\w*)\n([\s\S]*?)\n```/;

// SQL lessons also carry the sample tables: the sandbox starts empty, so a Run needs them.
const SETUP_BLOCK = /Setup:\n\n```\w*\n([\s\S]*?)\n```/;

export function starterFromBody(contentBody) {
  const body = (contentBody ?? '').replace(/\r\n/g, '\n');
  const match = STARTER_BLOCK.exec(body);
  if (!match) return null;
  const setup = SETUP_BLOCK.exec(body.slice(Math.max(0, body.indexOf('## Practice'))))?.[1];
  return { language: match[1] || null, code: match[2], ...(setup && { setup }) };
}
