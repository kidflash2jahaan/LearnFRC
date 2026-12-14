export interface Resource {
  title: string;
  url: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: number; // index of the correct option
  explanation?: string;
}

/**
 * A quiz question as the browser gets it: the question and its options, with
 * no right answer and no explanation. Answers are graded on the server
 * (src/lib/app/quiz.ts), and the explanations come back with a pass.
 */
export interface QuizPrompt {
  question: string;
  options: string[];
}

export interface Lesson {
  id: string;
  module_id: string;
  slug: string;
  title: string;
  summary: string | null;
  content: string;
  key_takeaways: string[];
  resources: Resource[];
  quiz: QuizQuestion[];
  estimated_minutes: number;
  sort_order: number;
}

export interface Module {
  id: string;
  department_id: string;
  slug: string;
  title: string;
  overview: string | null;
  sort_order: number;
  is_prerequisite?: boolean;
  lessons: Lesson[];
}

export interface Department {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  difficulty: string | null;
  estimated_hours: number | null;
  what_youll_learn: string[];
  prerequisites: string[];
  tools: string[];
  sources: Resource[];
  accent: string;
  icon: string;
  sort_order: number;
  modules?: Module[];
}

/**
 * A `profiles` row as the site reads it. The table also has an avatar column
 * that nothing shows any more: profile pictures are initials only
 * (src/lib/app/avatar.ts), so it is left out here. Only the Settings rules in
 * src/lib/app/profile.ts read it, to compare a sent link and to delete it.
 */
export interface Profile {
  id: string;
  username: string | null;
  full_name: string | null;
  team_number: number | null;
  bio: string | null;
  role: string;
  xp: number;
  hide_name: boolean;
  created_at: string;
  /** Reminder emails on. Only ever true by the member's own choice. */
  email_opt_in?: boolean | null;
  /** When the member said yes or no to reminders; null means not asked yet. */
  email_choice_at?: string | null;
  /**
   * The username was made by the database, not chosen (Google or Apple
   * sign-in, or a moderation rename). Cleared when the person keeps it or
   * picks their own on /account/username. See src/lib/usernames.ts.
   */
  username_generated?: boolean;
}

export interface Achievement {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  criteria: Record<string, unknown>;
  sort_order: number;
}

export interface UserAchievement {
  id: string;
  user_id: string;
  achievement_id: string;
  earned_at: string;
  achievement?: Achievement;
}

/** One member's roll-up, shown in the auto team view. */
export interface TeamMemberProgress {
  userId: string;
  name: string;
  username: string | null;
  role: string;
  xp: number;
  completed: number;
  lastActive: string | null;
  joinedAt: string;
}

/** A lesson flattened with the context needed for navigation / progress. */
export interface FlatLesson extends Lesson {
  moduleTitle: string;
  moduleSlug: string;
  departmentSlug: string;
  departmentName: string;
}
