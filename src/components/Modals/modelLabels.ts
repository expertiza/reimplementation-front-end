// Friendly plural names for the backend import/export model classes,
// so dialogs read "Import users" instead of "Import User".
const MODEL_LABELS: Record<string, string> = {
  User: "users",
  Course: "courses",
  Assignment: "assignments",
  Questionnaire: "questionnaires",
  Item: "items",
  Team: "teams",
  ProjectTopic: "topics",
  AssignmentParticipant: "participants for this assignment",
  CourseParticipant: "participants for this course",
};

export const getModelLabel = (modelClass: string): string =>
  MODEL_LABELS[modelClass] ?? `${modelClass.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}s`;
