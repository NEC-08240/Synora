import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { RequireRole, homeFor, useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import Hub from './pages/Hub.jsx';
import Workspace from './pages/Workspace.jsx';
import Activities from './pages/Activities.jsx';
import Quiz from './pages/Quiz.jsx';
import Progress from './pages/Progress.jsx';
import Platform from './pages/Platform.jsx';
import Analytics from './pages/Analytics.jsx';
import Manage from './pages/Manage.jsx';
import { GradingQueue, ActivitySubmissions, GradeSubmission } from './pages/Grading.jsx';
import { SubjectTopics, TopicActivities, ActivityEditor } from './pages/Authoring.jsx';
import TopicLessons from './pages/LessonAuthoring.jsx';
import { AdminUsers, AdminBatches, AdminAssignments } from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';
import { CourseList, CourseDetail } from './pages/Courses.jsx';
import Assessments from './pages/Assessments.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

function Root() {
  const { user } = useAuth();
  if (user === undefined) return null;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

// Role boundaries are enforced server-side; RequireRole only redirects. Faculty and Administrator share /manage.
export default function App() {
  const { pathname } = useLocation();
  return (
    // Keyed so that moving to another page clears a crashed screen.
    <ErrorBoundary key={pathname}>
      <Routes>
        <Route path="/" element={<Root />} />
        <Route path="/login" element={<Login />} />
        <Route path="/learn" element={<RequireRole roles={['Student']}><Hub /></RequireRole>} />
        <Route path="/learn/courses" element={<RequireRole roles={['Student']}><CourseList /></RequireRole>} />
        <Route path="/learn/courses/:subjectId" element={<RequireRole roles={['Student']}><CourseDetail /></RequireRole>} />
        <Route path="/learn/assessments" element={<RequireRole roles={['Student']}><Assessments /></RequireRole>} />
        <Route path="/learn/lessons/:lessonId" element={<RequireRole roles={['Student']}><Workspace /></RequireRole>} />
        <Route path="/learn/topics/:topicId/activities" element={<RequireRole roles={['Student']}><Activities /></RequireRole>} />
        <Route path="/learn/activities/:activityId" element={<RequireRole roles={['Student']}><Quiz /></RequireRole>} />
        <Route path="/learn/progress" element={<RequireRole roles={['Student']}><Progress /></RequireRole>} />
        <Route path="/manage" element={<RequireRole roles={['Faculty', 'Administrator']}><Manage /></RequireRole>} />
        <Route path="/manage/analytics" element={<RequireRole roles={['Faculty', 'Administrator']}><Analytics /></RequireRole>} />
        <Route path="/manage/grading" element={<RequireRole roles={['Faculty', 'Administrator']}><GradingQueue /></RequireRole>} />
        <Route path="/manage/activities/:activityId/submissions" element={<RequireRole roles={['Faculty', 'Administrator']}><ActivitySubmissions /></RequireRole>} />
        <Route path="/manage/submissions/:submissionId" element={<RequireRole roles={['Faculty', 'Administrator']}><GradeSubmission /></RequireRole>} />
        <Route path="/manage/subjects/:subjectId" element={<RequireRole roles={['Faculty', 'Administrator']}><SubjectTopics /></RequireRole>} />
        <Route path="/manage/lessons/:lessonId/preview" element={<RequireRole roles={['Faculty', 'Administrator']}><Workspace /></RequireRole>} />
        <Route path="/manage/topics/:topicId/lessons" element={<RequireRole roles={['Faculty', 'Administrator']}><TopicLessons /></RequireRole>} />
        <Route path="/manage/topics/:topicId/activities" element={<RequireRole roles={['Faculty', 'Administrator']}><TopicActivities /></RequireRole>} />
        <Route path="/manage/topics/:topicId/activities/new" element={<RequireRole roles={['Faculty', 'Administrator']}><ActivityEditor /></RequireRole>} />
        <Route path="/manage/activities/:activityId/edit" element={<RequireRole roles={['Faculty', 'Administrator']}><ActivityEditor /></RequireRole>} />
        <Route path="/manage/platform" element={<RequireRole roles={['Administrator']}><Platform /></RequireRole>} />
        <Route path="/manage/users" element={<RequireRole roles={['Administrator']}><AdminUsers /></RequireRole>} />
        <Route path="/manage/batches" element={<RequireRole roles={['Administrator']}><AdminBatches /></RequireRole>} />
        <Route path="/manage/assignments" element={<RequireRole roles={['Administrator']}><AdminAssignments /></RequireRole>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  );
}
