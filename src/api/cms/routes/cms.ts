import { cmsAuth } from '../../../cms/users';

/**
 * /api/cms/* — the backend of the LearnSteer dashboard (dashboard/).
 * `auth: false` turns off Strapi's content-API auth (users-permissions / API
 * tokens); cmsAuth checks the dashboard session instead and sets the admin
 * user on the request, so the review workflow rules still apply.
 */
const authed = { auth: false as const, middlewares: [(ctx: any, next: any) => cmsAuth(strapi)(ctx, next)] };
const open = { auth: false as const };

const r = (method: string, path: string, handler: string, config: object = authed) => ({
  method,
  path: `/cms${path}`,
  handler: `cms.${handler}`,
  config,
});

export default {
  routes: [
    r('POST', '/auth/login', 'login', open),
    r('POST', '/auth/signup', 'signup', open),
    r('POST', '/auth/forgot-password', 'forgotPassword', open),
    r('GET', '/auth/me', 'me'),
    r('POST', '/auth/complete-simulation', 'completeSimulation'),
    r('PUT', '/auth/avatar', 'updateAvatar'),
    r('PUT', '/auth/password', 'changePassword'),

    r('GET', '/users', 'listUsers'),
    r('POST', '/users', 'createUser'),
    r('POST', '/users/:id/approve', 'approveUser'),
    r('POST', '/users/:id/simulation', 'setUserSimulation'),
    r('POST', '/users/:id/resend-welcome', 'resendWelcome'),
    r('POST', '/users/:id/toggle-status', 'toggleUserStatus'),
    r('PUT', '/users/:id/role', 'changeUserRole'),
    r('DELETE', '/users/:id', 'deleteUser'),

    r('GET', '/hierarchy', 'hierarchy'),
    r('GET', '/content', 'contentItems'),
    r('GET', '/quizzes', 'quizzes'),
    r('GET', '/quizzes/:id', 'quizById'),
    r('POST', '/subjects', 'createSubject'),
    r('PUT', '/subjects/:id', 'updateSubject'),
    r('POST', '/units', 'createUnit'),
    r('PUT', '/units/:id', 'updateUnit'),
    r('POST', '/lessons', 'createLesson'),
    r('PUT', '/lessons/:id', 'updateLesson'),
    r('POST', '/lessons/:id/approve', 'approveLesson'),
    r('POST', '/lessons/:id/publish', 'publishLesson'),
    r('POST', '/lessons/:id/request-revision', 'requestRevision'),
    r('POST', '/lessons/:id/request-unpublish', 'requestUnpublishLesson'),
    r('POST', '/lessons/:id/approve-unpublish', 'resolveUnpublishLesson'),
    r('POST', '/lessons/:id/hide', 'setLessonHidden'),
    r('POST', '/quizzes', 'createQuiz'),
    r('PUT', '/quizzes/:id', 'updateQuiz'),
    r('POST', '/quizzes/:id/request-unpublish', 'requestUnpublishQuiz'),
    r('POST', '/quizzes/:id/approve-unpublish', 'resolveUnpublishQuiz'),
    r('POST', '/quizzes/:id/hide', 'setQuizHidden'),
    r('DELETE', '/entities/:type/:id', 'deleteEntity'),

    r('GET', '/emails', 'emailLogs'),
    r('DELETE', '/emails', 'clearEmailLogs'),

    r('GET', '/simulations/logs', 'simulationLogs'),
    r('POST', '/simulations/reset-all', 'resetAllSimulations'),

    r('POST', '/upload', 'upload'),
    r('POST', '/sync/student-platform', 'syncStudentPlatform'),

    r('GET', '/system/maintenance', 'getMaintenance', open),
    r('PUT', '/system/maintenance', 'setMaintenance'),
  ],
};
