// Lessons store the practice starter only inside ContentBody (renderLessonBody in backend/content/*.js).
// This recovers { language, code } from the "Starter code:" fence so the workspace can seed the editor.
const STARTER_BLOCK = /Starter code:\n\n```(\w*)\n([\s\S]*?)\n```/;

export function starterFromBody(contentBody) {
  const match = STARTER_BLOCK.exec(contentBody ?? '');
  return match ? { language: match[1] || null, code: match[2] } : null;
}
