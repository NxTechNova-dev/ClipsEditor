// Runtime-safe feature keys for both type and value usage
export const FeatureKey = {
  ai_clip_generation: 'ai_clip_generation',
  short_to_short: 'short_to_short',
  faceless_video: 'faceless_video',
  auto_broll: 'auto_broll',
  direct_publishing: 'direct_publishing',
  social_accounts: 'social_accounts',
  schedule_publishing: 'schedule_publishing',
  analytics_dashboard: 'analytics_dashboard',
  templates_library: 'templates_library',
  storage_management: 'storage_management',
  api_access: 'api_access',
  priority_support: 'priority_support',
  face_training: 'face_training',
  voice_cloning: 'voice_cloning',
  smart_cropping: 'smart_cropping',
  auto_captions: 'auto_captions',
  framing_preserve_frame: 'framing_preserve_frame',
  framing_smart: 'framing_smart',
  high_quality_captions: 'high_quality_captions',
} as const;

export type FeatureKey = (typeof FeatureKey)[keyof typeof FeatureKey];

export interface FeatureDefinition {
  key: FeatureKey;
  name: string;
  description: string;
  category: string;
  isExperimental?: boolean;
  navPath?: string;
  creditCost?: number;         // Base credits per use
  isGpuIntensive?: boolean;    // Requires GPU processing
  tooltip?: string;            // Short help text
}

export const FEATURE_DEFINITIONS: FeatureDefinition[] = [
  {
    key: FeatureKey.ai_clip_generation,
    name: 'AI Clip Generation',
    description: 'Detects engaging moments and transforms long videos into shorts.',
    category: 'Creation',
    navPath: '/dashboard/home',
  },
  {
    key: FeatureKey.short_to_short,
    name: 'Short-to-Short Editing',
    description: 'Upload an existing short and polish it with AI enhancements.',
    category: 'Creation',
    navPath: '/dashboard/home',
  },
  {
    key: FeatureKey.faceless_video,
    name: 'Faceless Video',
    description: 'Generate faceless videos with AI-generated visuals and voice.',
    category: 'Creation',
    navPath: '/dashboard/home?feature=faceless',
  },
  {
    key: FeatureKey.auto_broll,
    name: 'Auto B-roll',
    description: 'Automatically selects relevant b-roll for your edits.',
    category: 'Enhancement',
  },
  {
    key: FeatureKey.direct_publishing,
    name: 'Direct Publishing',
    description: 'Publish directly to connected social accounts.',
    category: 'Publishing',
    navPath: '/dashboard/schedule',
  },
  {
    key: FeatureKey.social_accounts,
    name: 'Social Account Connections',
    description: 'Link and manage social accounts for publishing.',
    category: 'Publishing',
    navPath: '/dashboard/social-accounts',
  },
  {
    key: FeatureKey.schedule_publishing,
    name: 'Scheduling',
    description: 'Schedule content to publish automatically.',
    category: 'Publishing',
    navPath: '/dashboard/schedule',
  },
  {
    key: FeatureKey.analytics_dashboard,
    name: 'Performance Analytics',
    description: 'View performance metrics and dashboards.',
    category: 'Insights',
    navPath: '/dashboard/analytics',
  },
  {
    key: FeatureKey.templates_library,
    name: 'Templates Library',
    description: 'Access premium templates for faster edits.',
    category: 'Creation',
    navPath: '/dashboard/templates',
  },
  {
    key: FeatureKey.storage_management,
    name: 'Storage',
    description: 'Manage media storage and limits.',
    category: 'Account',
    navPath: '/dashboard/storage',
  },
  {
    key: FeatureKey.api_access,
    name: 'API Access',
    description: 'Use the Editur AI API for programmatic workflows.',
    category: 'Developer',
    navPath: '/dashboard/api',
  },
  {
    key: FeatureKey.priority_support,
    name: 'Priority Support',
    description: 'Accelerated support for top-tier plans.',
    category: 'Support',
  },
  {
    key: FeatureKey.face_training,
    name: 'Face ID Training',
    description: 'Train custom Face IDs for digital twins.',
    category: 'Creation',
    navPath: '/dashboard/generate/training',
  },
  {
    key: FeatureKey.voice_cloning,
    name: 'Voice Cloning',
    description: 'Clone voices for text-to-speech generation.',
    category: 'Creation',
    navPath: '/dashboard/generate/training',
    creditCost: 50,
    isGpuIntensive: true,
    tooltip: 'Create AI voice clones from audio samples',
  },
  {
    key: FeatureKey.smart_cropping,
    name: 'Smart Cropping',
    description: 'AI-powered face tracking for optimal 9:16 framing.',
    category: 'Enhancement',
    creditCost: 10,
    isGpuIntensive: true,
    tooltip: 'Uses AI to keep faces centered in frame',
  },
  {
    key: FeatureKey.auto_captions,
    name: 'Auto Captions',
    description: 'Automatically generate styled subtitles.',
    category: 'Enhancement',
    creditCost: 5,
    isGpuIntensive: false,
    tooltip: 'AI transcription with stylized captions',
  },
  {
    key: FeatureKey.framing_preserve_frame,
    name: 'Preserve Frame',
    description: 'Keep full frame visible without cropping, with customizable background.',
    category: 'Enhancement',
    creditCost: 0,
    isGpuIntensive: false,
    tooltip: 'Keeps your entire screen visible. Perfect for tutorials and screen recordings.',
  },
  {
    key: FeatureKey.framing_smart,
    name: 'Smart Framing',
    description: 'AI auto-detects content type and chooses optimal framing per clip.',
    category: 'Enhancement',
    creditCost: 20,
    isGpuIntensive: true,
    tooltip: 'Analyzes each clip to decide between cropping (faces) or preserving (screens).',
  },
  {
    key: FeatureKey.high_quality_captions,
    name: 'High Quality Captions',
    description: 'Vector-based caption rendering with perfect rounded corners and advanced styling.',
    category: 'Enhancement',
    creditCost: 0, // Multiplier based
    isGpuIntensive: false,
    tooltip: 'Enables Hormozi-style rounded corners and advanced animations in export.',
  },
];

export const FEATURE_DEFINITION_MAP = new Map(
  FEATURE_DEFINITIONS.map((feature) => [feature.key, feature])
);
