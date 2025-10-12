/**
 * Credit conversion utilities for subscription plans
 * 
 * Credit consumption rates:
 * - Video processing (per minute): 10 credits
 * - Clip generation (per minute): 5 credits  
 * - No watermark multiplier: 3x credits
 * - Auto captions: +2 credits per minute
 */

export interface CreditConversion {
  inputVideos: number;      // Number of videos that can be uploaded
  inputMinutes: number;     // Total minutes of video that can be processed
  reels: number;            // Number of clips/reels that can be generated
}

export interface CreditRates {
  videoProcessingPerMinute: number;   // Credits per minute for video processing
  clipGenerationPerMinute: number;    // Credits per minute for clip generation
  autoCaptionsPerMinute: number;      // Additional credits for auto captions
  noWatermarkMultiplier: number;      // Multiplier for no watermark
}

// Default credit rates
export const DEFAULT_CREDIT_RATES: CreditRates = {
  videoProcessingPerMinute: 10,
  clipGenerationPerMinute: 5,
  autoCaptionsPerMinute: 2,
  noWatermarkMultiplier: 3
};

/**
 * Convert credits to estimated usage limits
 * Uses ceiling values to show the maximum possible usage
 */
export function convertCreditsToLimits(
  totalCredits: number,
  features: {
    autoCaptions?: boolean;
    noWatermark?: boolean;
  } = {},
  rates: CreditRates = DEFAULT_CREDIT_RATES
): CreditConversion {
  // Calculate base rates with feature modifiers
  let videoProcessingRate = rates.videoProcessingPerMinute;
  let clipGenerationRate = rates.clipGenerationPerMinute;

  // Add auto captions cost
  if (features.autoCaptions) {
    videoProcessingRate += rates.autoCaptionsPerMinute;
    clipGenerationRate += rates.autoCaptionsPerMinute;
  }

  // Apply no watermark multiplier
  if (features.noWatermark) {
    videoProcessingRate *= rates.noWatermarkMultiplier;
    clipGenerationRate *= rates.noWatermarkMultiplier;
  }

  // Calculate limits using ceiling to show best-case scenario
  const inputMinutes = Math.ceil(totalCredits / videoProcessingRate);
  const reels = Math.ceil(totalCredits / clipGenerationRate);
  
  // Estimate number of input videos (assuming average 5-minute videos)
  const averageVideoLength = 5; // minutes
  const inputVideos = Math.ceil(inputMinutes / averageVideoLength);

  return {
    inputVideos,
    inputMinutes,
    reels
  };
}

/**
 * Calculate credits needed for specific usage
 */
export function calculateCreditsNeeded(
  minutes: number,
  isClipGeneration: boolean = false,
  features: {
    autoCaptions?: boolean;
    noWatermark?: boolean;
  } = {},
  rates: CreditRates = DEFAULT_CREDIT_RATES
): number {
  let baseRate = isClipGeneration 
    ? rates.clipGenerationPerMinute 
    : rates.videoProcessingPerMinute;

  // Add auto captions cost
  if (features.autoCaptions) {
    baseRate += rates.autoCaptionsPerMinute;
  }

  // Apply no watermark multiplier
  if (features.noWatermark) {
    baseRate *= rates.noWatermarkMultiplier;
  }

  return Math.ceil(minutes * baseRate);
}

/**
 * Get credit consumption parameters for API calls
 */
export function getCreditParams(planFeatures: {
  autoCaptions?: boolean;
  noWatermark?: boolean;
}): { haveWatermark: boolean; autoCaptions: boolean } {
  return {
    haveWatermark: !planFeatures.noWatermark,
    autoCaptions: !!planFeatures.autoCaptions
  };
}

/**
 * Format credit conversion for display
 */
export function formatCreditConversion(conversion: CreditConversion): string {
  return `Up to ${conversion.inputVideos} videos (${conversion.inputMinutes} minutes) • ${conversion.reels} reels`;
}

/**
 * Validate if user can perform action based on credits and features
 */
export function canPerformAction(
  userCredits: number,
  requiredCredits: number,
  planFeatures: any,
  actionType: 'upload' | 'clip' | 'social_account'
): { allowed: boolean; reason?: string } {
  // Check credits
  if (userCredits < requiredCredits) {
    return {
      allowed: false,
      reason: `Insufficient credits. Required: ${requiredCredits}, Available: ${userCredits}`
    };
  }

  // Check social account limits
  if (actionType === 'social_account') {
    // This would need to be checked against current connected accounts
    // Implementation would be in the calling function
  }

  return { allowed: true };
}