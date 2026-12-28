import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import AdministratorLayout from "./layout/Administrator";
import RootLayout from "./layout/Root";
import ManageUserTypes, { loader as loadUsers } from "./pages/Administrator/ManageUserTypes";
import AssignmentEditor from "./pages/Assignments/AssignmentEditor";
import CreateAssignment from "./pages/Assignments/CreateAssignment";
import { loadAssignment } from "./pages/Assignments/AssignmentUtil";
import ResponseMappings from "./pages/ResponseMappings/ResponseMappings";
import CreateTeams from "./pages/Assignments/CreateTeams";
import ViewDelayedJobs from "./pages/Assignments/ViewDelayedJobs";
import ViewReports from "./pages/Assignments/ViewReports";
import ViewScores from "./pages/Assignments/ViewScores";
import ViewSubmissions from "./pages/Assignments/ViewSubmissions";
import SubmissionHistory from "./pages/Assignments/SubmissionHistory";
import SubmittedContent from "./pages/Assignments/SubmittedContent";
import Login from "./pages/Authentication/Login";
import Logout from "./pages/Authentication/Logout";
import Courses from "./pages/Courses/Course";
import CourseEditor from "./pages/Courses/CourseEditor";
import { loadCourseInstructorDataAndInstitutions } from "./pages/Courses/CourseUtil";
import CourseGradeSummaryPage from "./pages/Courses/CourseGradeSummaryPage";
import CourseAllReviewsPage from "./pages/Courses/CourseAllReviewsPage";
import Questionnaire from "./pages/Questionnaires/Questionnaire";
import LegacyQuestionnaireRedirect from "./pages/Questionnaires/LegacyQuestionnaireRedirect";
import QuestionnaireEditor from "./pages/Questionnaires/QuestionnaireEditor";
import { loadQuestionnaire } from "./pages/Questionnaires/QuestionnaireUtils";
import Email_the_author from "./pages/Email_the_author/email_the_author";
import Home from "./pages/Home";
import InstitutionEditor, { loadInstitution } from "./pages/Institutions/InstitutionEditor";
import Institutions, { loadInstitutions } from "./pages/Institutions/Institutions";
import Participants from "./pages/Participants/Participant";
import ParticipantEditor from "./pages/Participants/ParticipantEditor";
import ParticipantAddEditor from "./pages/Participants/ParticipantAddEditor";
import ParticipantAuthorizationEditor from "./pages/Participants/ParticipantAuthorizationEditor";
import ParticipantsAPI from "./pages/Participants/ParticipantsAPI";
import ParticipantsDemo from "./pages/Participants/ParticipantsDemo";
import {
  loadParticipantAuthorization,
  loadParticipantDataRolesAndInstitutions,
} from "./pages/Participants/participantUtil";
import EditProfile from "./pages/Profile/Edit";
import Reviews from "./pages/Reviews/reviews";
import ReviewTableau from "./pages/ReviewTableau/ReviewTableau";
import RoleEditor, { loadAvailableRole } from "./pages/Roles/RoleEditor";
import Roles, { loadRoles } from "./pages/Roles/Roles";
import TA from "./pages/TA/TA";
import TAEditor from "./pages/TA/TAEditor";
import { loadTAs } from "./pages/TA/TAUtil";
import Users from "./pages/Users/User";
import UserEditor from "./pages/Users/UserEditor";
import { loadUserDataRolesAndInstitutions } from "./pages/Users/userUtil";
import TeamPeerGrades from "./pages/ViewTeamGrades/TeamPeerGrades";
import ErrorPage from "./router/ErrorPage";
import NotFound from "./router/NotFound";
import ProtectedRoute from "./router/ProtectedRoute";
import { ROLE } from "./utils/interfaces";
import AssignReviewer from "./pages/Assignments/AssignReviewer";
import StudentTasks from "./pages/StudentTasks/StudentTasks";
import StudentTaskDetail from "pages/StudentTasks/StudentTaskDetail";
import StudentReviewList from "pages/StudentTasks/StudentReviewList";
import StudentQuizList from "pages/StudentTasks/StudentQuizList";
import StudentTeams from "./pages/Student Teams/StudentTeamView";
import StudentTeamView from "./pages/Student Teams/StudentTeamView";
import NewTeammateAdvertisement from "./pages/Student Teams/NewTeammateAdvertisement";
import TeammateReview from "./pages/Student Teams/TeammateReview";
import SignupSheet from "components/SignupSheet/SignupSheet";
import PartnerAdvertisements from "components/SignupSheet/PartnerAdvertisements";
import Duties from "./pages/Duties/Duties";
import DutyEditor from "./pages/Duties/DutyEditor";
import ReviewReportPage from "./pages/Reviews/ReviewReportPage";
import TeammateReviewReportPage from "./pages/Reviews/TeammateReviewReportPage";
import ReviewDetailPage from "./pages/Reviews/ReviewDetailPage";
import ResponsePage from "./pages/Responses/ResponsePage";
function App() {
  const router = createBrowserRouter([
    {
      path: "/",
      element: <RootLayout />,
      errorElement: <ErrorPage />,
      children: [
        { index: true, element: <ProtectedRoute element={<Home />} /> },
        { path: "login", element: <Login /> },
        { path: "logout", element: <ProtectedRoute element={<Logout />} /> },

        {
          path: "view-team-grades",
          element: <ProtectedRoute element={<TeamPeerGrades />} />,
        },
        {
          path: "edit-questionnaire",
          element: <ProtectedRoute element={<Questionnaire />} />,
        },
        {
          path: "student_task_detail/:id",
          element: (
            <ProtectedRoute element={<StudentTaskDetail />} leastPrivilegeRole={ROLE.STUDENT} />
          ),
        },
        {
          path: "student_quizzes/list/:assignmentId",
          element: (
            <ProtectedRoute element={<StudentQuizList />} leastPrivilegeRole={ROLE.STUDENT} />
          ),
        },
        {
          path: "student_review/list/:assignmentId",
          element: (
            <ProtectedRoute element={<StudentReviewList />} leastPrivilegeRole={ROLE.STUDENT} />
          ),
        },
        {
          path: "assignments/edit/:id",
          element: <AssignmentEditor mode="update" />,
          loader: loadAssignment,
        },
        {
          path: "assignments/edit/:id/createteams",
          element: <CreateTeams />,
          loader: loadAssignment,
        },

        // Assign Reviewer: no route loader (component handles localStorage/URL id)
        {
          path: "assignments/edit/:id/responsemappings",
          element: <ResponseMappings />,
        },

        {
          path: "assignments/edit/:id/assignreviewer",
          element: <AssignReviewer />,
          loader: loadAssignment,
        },

        {
          path: "assignments/edit/:id/viewsubmissions",
          element: <ViewSubmissions />,
          loader: loadAssignment,
        },
        {
          path: "assignments/edit/:id/viewsubmissions/:teamId/history",
          element: <SubmissionHistory />,
        },
        {
          path: "assignments/edit/:id/viewscores",
          element: <ViewScores />,
          loader: loadAssignment,
        },
        {
          path: "assignments/edit/:id/viewreports",
          element: <ViewReports />,
          loader: loadAssignment,
        },
        {
          path: "assignments/edit/:id/viewdelayedjobs",
          element: <ViewDelayedJobs />,
          loader: loadAssignment,
        },

        {
          path: "assignments/new",
          element: <ProtectedRoute element={<CreateAssignment />} leastPrivilegeRole={ROLE.TA} />,
        },

        {
          path: "assignments/:assignmentId/signup_sheet",
          element: <ProtectedRoute element={<SignupSheet />} />,
        },
        {
          path: "topics/:topicId/partner_advertisements",
          element: <ProtectedRoute element={<PartnerAdvertisements />} />,
        },

        {
          path: "student_teams/view",
          element: <ProtectedRoute element={<StudentTeamView />} />,
        },
        {
          path: "advertise_for_partner",
          element: <ProtectedRoute element={<NewTeammateAdvertisement />} />,
        },
        {
          path: "response/new",
          element: <ProtectedRoute element={<TeammateReview />} />,
        },
        {
          path: "student_teams",
          element: <ProtectedRoute element={<StudentTeams />} />,
          children: [
            {
              path: "view",
              element: <StudentTeamView />,
            },
          ],
        },
        {
          path: "advertise_for_partner",
          element: <ProtectedRoute element={<NewTeammateAdvertisement />} />,
        },
        {
          path: "response/new",
          element: <ProtectedRoute element={<TeammateReview />} />,
        },
        {
          path: "users",
          element: <ProtectedRoute element={<Users />} leastPrivilegeRole={ROLE.TA} />,
          children: [
            {
              path: "new",
              element: <UserEditor mode="create" />,
              loader: loadUserDataRolesAndInstitutions,
            },
            {
              path: "edit/:id",
              element: <UserEditor mode="update" />,
              loader: loadUserDataRolesAndInstitutions,
            },
            {
              path: ":id",
              element: <UserEditor mode="update" />,
              loader: loadUserDataRolesAndInstitutions,
            },
          ],
        },

        {
          path: "student_tasks/participants",
          element: <Participants type="student_tasks" id={1} />,
          children: [
            {
              path: "new",
              element: <ParticipantEditor mode="create" type="student_tasks" />,
              loader: loadParticipantDataRolesAndInstitutions,
            },
            {
              path: "edit/:id",
              element: <ParticipantAuthorizationEditor />,
              loader: loadParticipantAuthorization,
            },
          ],
        },

        {
          path: "profile",
          element: <ProtectedRoute element={<EditProfile />} />,
        },

        {
          path: "assignments/edit/:assignmentId/participants",
          element: <Participants type="student_tasks" id={1} />,
          children: [
            {
              path: "new",
              element: <ParticipantAddEditor />,
            },
            {
              path: "edit/:id",
              element: <ParticipantAuthorizationEditor />,
              loader: loadParticipantAuthorization,
            },
          ],
        },

        {
          path: "student_tasks/edit/:assignmentId/participants",
          element: <Participants type="student_tasks" id={1} />,
          children: [
            {
              path: "new",
              element: <ParticipantAddEditor />,
            },
            {
              path: "edit/:id",
              element: <ParticipantAuthorizationEditor />,
              loader: loadParticipantAuthorization,
            },
          ],
        },

        {
          path: "courses/participants",
          element: <Participants type="courses" id={1} />,
          children: [
            {
              path: "new",
              element: <ParticipantEditor mode="create" type="courses" />,
              loader: loadParticipantDataRolesAndInstitutions,
            },
            {
              path: "edit/:id",
              element: <ParticipantAuthorizationEditor />,
              loader: loadParticipantAuthorization,
            },
          ],
        },
        {
          path: "reviews",
          element: <Reviews />,
        },
        {
          path: "review-tableau",
          element: <ProtectedRoute element={<ReviewTableau />} />,
        },
        {
          path: "demo/participants",
          element: <ParticipantsDemo />,
        },
        {
          path: "participants",
          element: <ProtectedRoute element={<ParticipantsAPI />} />,
        },
        {
          path: "email_the_author",
          element: <Email_the_author />,
        },
        {
          path: "duties",
          element: <ProtectedRoute element={<Duties />} leastPrivilegeRole={ROLE.TA} />,
          children: [
            { path: "new", element: <DutyEditor mode="create" /> },
            { path: "edit/:id", element: <DutyEditor mode="update" /> },
          ],
        },
        {
          path: "student_tasks",
          element: <ProtectedRoute element={<StudentTasks />} />,
        },
        {
          path: "student_tasks/:assignmentId",
          element: <ProtectedRoute element={<StudentTasks />} />,
        },
        {
          // Student-facing submission page. The param is a participant id, which
          // is what every submitted_content endpoint keys off.
          path: "student_tasks/:participantId/submit",
          element: <ProtectedRoute element={<SubmittedContent />} />,
        },
        {
          path: "assignments/:id/review",
          element: <ReviewReportPage />,
        },
        {
          path: "assignments/:id/teammate-review",
          element: <TeammateReviewReportPage />,
        },
        {
          path: "review-detail",
          element: <ReviewDetailPage />,
        },
        {
          path: "assignments/:assignmentId/responses/:mappingId",
          element: <ProtectedRoute element={<ResponsePage />} />,
        },
        // Fixed the missing comma and added an opening curly brace
        {
          path: "courses",
          element: <ProtectedRoute element={<Courses />} leastPrivilegeRole={ROLE.TA} />,
          children: [
            {
              path: "new",
              element: <CourseEditor mode="create" />,
              loader: loadCourseInstructorDataAndInstitutions,
            },
            {
              path: "edit/:id",
              element: <CourseEditor mode="update" />,
              loader: loadCourseInstructorDataAndInstitutions,
            },
            {
              path: ":courseId/tas",
              element: <ProtectedRoute element={<TA />} leastPrivilegeRole={ROLE.TA} />,
              children: [
                {
                  path: "new",
                  element: <TAEditor mode="create" />,
                  loader: loadTAs,
                },
              ],
            },
          ],
        },

        {
          path: "courses/:courseId/course-report/grade-summary",
          element: (
            <ProtectedRoute element={<CourseGradeSummaryPage />} leastPrivilegeRole={ROLE.TA} />
          ),
        },
        {
          path: "courses/:courseId/course-report/all-reviews",
          element: (
            <ProtectedRoute element={<CourseAllReviewsPage />} leastPrivilegeRole={ROLE.TA} />
          ),
        },

        {
          path: "administrator",
          element: (
            <ProtectedRoute element={<AdministratorLayout />} leastPrivilegeRole={ROLE.ADMIN} />
          ),
          children: [
            {
              id: "roles",
              path: "roles",
              element: <Roles />,
              loader: loadRoles,
              children: [
                {
                  path: "new",
                  element: <RoleEditor mode="create" />,
                },
                {
                  id: "edit-role",
                  path: "edit/:id",
                  element: <RoleEditor mode="update" />,
                  loader: loadAvailableRole,
                },
              ],
            },
            {
              path: "institutions",
              element: <Institutions />,
              loader: loadInstitutions,
              children: [
                {
                  path: "new",
                  element: <InstitutionEditor mode="create" />,
                },
                {
                  path: "edit/:id",
                  element: <InstitutionEditor mode="update" />,
                  loader: loadInstitution,
                },
              ],
            },
            {
              path: ":user_type",
              element: <ManageUserTypes />,
              loader: loadUsers,
              children: [
                {
                  path: "new",
                  element: <Navigate to="/users/new" />,
                },

                {
                  path: "edit/:id",
                  element: <Navigate to="/users/edit/:id" />,
                },
              ],
            },
            {
              path: "questionnaire/edit/:id",
              element: <LegacyQuestionnaireRedirect />,
            },
            {
              path: "questionnaire",
              element: <Questionnaire />,
              loader: loadQuestionnaire,
            },
          ],
        },

        { path: "*", element: <NotFound /> },
        {
          path: "questionnaire/edit/:id",
          element: <LegacyQuestionnaireRedirect />,
        },
        {
          path: "questionnaire",
          element: <Questionnaire />,
          loader: loadQuestionnaire,
        },

        {
          path: "questionnaires",
          element: (
            <ProtectedRoute element={<Questionnaire />} leastPrivilegeRole={ROLE.INSTRUCTOR} />
          ),
          loader: loadQuestionnaire,
        },
        {
          path: "questionnaires/new",
          element: (
            <ProtectedRoute
              element={<QuestionnaireEditor mode="create" />}
              leastPrivilegeRole={ROLE.INSTRUCTOR}
            />
          ),
          loader: loadQuestionnaire,
        },
        {
          path: "questionnaires/edit/:id",
          element: (
            <ProtectedRoute
              element={<QuestionnaireEditor mode="update" />}
              leastPrivilegeRole={ROLE.INSTRUCTOR}
            />
          ),
          loader: loadQuestionnaire,
        },
      ],
    },
  ]);

  return <RouterProvider router={router} />;
}

export default App;
