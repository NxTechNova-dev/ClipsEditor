export type FeatureKey =
  | 'ai_clip_generation'
  | 'short_to_short'
  | 'faceless_video'
  | 'auto_broll'
  | 'direct_publishing'
  | 'social_accounts'
  | 'schedule_publishing'
  | 'analytics_dashboard'
  | 'templates_library'
  | 'storage_management'
  | 'api_access'
  | 'priority_support';

export interface FeatureDefinition {
  key: FeatureKey;
  name: string;
  description: string;
  category: string;
  isExperimental?: boolean;
  navPath?: string;
}

export const FEATURE_DEFINITIONS: FeatureDefinition[] = [
  {
    key: 'ai_clip_generation',
    name: 'AI Clip Generation',
    description: 'Detects engaging moments and transforms long videos into shorts.',
    category: 'Creation',
    navPath: '/dashboard/home',
  },
  {
    key: 'short_to_short',
    name: 'Short-to-Short Editing',
    description: 'Upload an existing short and polish it with AI enhancements.',
    category: 'Creation',
    navPath: '/dashboard/home',
  },
  {
    key: 'faceless_video',
    name: 'Faceless Video',
    description: 'Generate faceless videos with AI-generated visuals and voice.',
    category: 'Creation',
    navPath: '/dashboard/home?feature=faceless',
  },
  {
    key: 'auto_broll',
    name: 'Auto B-roll',
    description: 'Automatically selects relevant b-roll for your edits.',
    category: 'Enhancement',
  },
  {
    key: 'direct_publishing',
    name: 'Direct Publishing',
    description: 'Publish directly to connected social accounts.',
    category: 'Publishing',
    navPath: '/dashboard/schedule',
  },
  {
    key: 'social_accounts',
    name: 'Social Account Connections',
    description: 'Link and manage social accounts for publishing.',
    category: 'Publishing',
    navPath: '/dashboard/social-accounts',
  },
  {
    key: 'schedule_publishing',
    name: 'Scheduling',
    description: 'Schedule content to publish automatically.',
    category: 'Publishing',
    navPath: '/dashboard/schedule',
  },
  {
    key: 'analytics_dashboard',
    name: 'Performance Analytics',
    description: 'View performance metrics and dashboards.',
    category: 'Insights',
    navPath: '/dashboard/analytics',
  },
  {
    key: 'templates_library',
    name: 'Templates Library',
    description: 'Access premium templates for faster edits.',
    category: 'Creation',
    navPath: '/dashboard/templates',
  },
  {
    key: 'storage_management',
    name: 'Storage',
    description: 'Manage media storage and limits.',
    category: 'Account',
    navPath: '/dashboard/storage',
  },
  {
    key: 'api_access',
    name: 'API Access',
    description: 'Use the Editur AI API for programmatic workflows.',
    category: 'Developer',
    navPath: '/dashboard/api',
  },
  {
    key: 'priority_support',
    name: 'Priority Support',
    description: 'Accelerated support for top-tier plans.',
    category: 'Support',
  },
];

export const FEATURE_DEFINITION_MAP = new Map(
  FEATURE_DEFINITIONS.map((feature) => [feature.key, feature])
);
