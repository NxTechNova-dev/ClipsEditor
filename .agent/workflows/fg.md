---
description: Feature gating
---

# FEATURE GATING

ALWAYS IMPLEMENT DETAILED AND COMPLETE feature gating system for a SaaS application with subscription plans, credit-based billing, and feature-specific limits.

admin should be able to toggle enable / disable) and put limits on all features

A feature could possibly consume the credits or should have default limit quota 
When a user reach to the limit i.e. finish the credits or consumes the quota allowed for that feature limits, he'll be told to upgrade the plan 
If he has the most upgrade plan then he might be redirected to buy credits or increase limits page (whatever is relevant)

that must have a component in the bottom called "Talk to Sales"

 
You must think hard and reason on pricing, think hard what features will cost how much and how much upsell do we need to put (normally 2x), first create the default pricing later admin can change it if there was a problem

There can be a question mark to the features where users might get confused so add a small "?" icon that will show the in very simple short words what this feature is used for 

So all features must also have a description that it will show when user toggle on that in pricing table etc  

All the features must be properly used if the plan allow the user otherwise user will be told to upgrade the plan



## REQUIREMENTS

###  1. FEATURE REGISTRY SYSTEM 
- Define all features with: name, description, category, credit cost, usage limits, help tooltips
- Categorize features: Creation, Enhancement, Publishing, Insights, Account, Developer, Support
- Include enterprise-only features requiring "Talk to Sales"

###  2. CREDIT-BASED FEATURE GATING 
- Features consume credits per use (e.g., 25 credits per AI clip generation)
- Monthly usage quotas per plan tier (Free: 5, Starter: 50, Pro: 200, Enterprise: unlimited)
- Automatic credit deduction when features are used
- Clear upgrade prompts when credits/limits exceeded

###  3. UX COMPONENTS NEEDED 
- `FeatureGate` component: Wraps features, shows upgrade prompt if disabled or finished limit
- `UpgradePrompt`: Clear CTA to upgrade plan or buy credits
- `QuotaExceededPrompt`: Shows remaining quota, upgrade options
- `FeatureTooltip`: Help icons with short descriptions
- `TalkToSales`: Enterprise contact form for premium features

###  4. PRICING STRATEGY 
- Implement 2x upsell logic: each tier provides 2x value of previous tier
- Feature add-ons: 2x markup on credit cost for individual purchases
- Enterprise tier: unlimited usage, custom features, dedicated support

###  5. USAGE TRACKING 
- Database schema for feature usage per month
- Real-time quota checking and enforcement
- Usage dashboard showing current vs. limit
- Automated notifications when approaching limits

###  6. INTEGRATION POINTS 
- Wrap all feature usage with gating checks
- Update dashboard to show feature status and usage
- Modify pricing page with detailed feature comparisons
- Add feature-specific upgrade flows

##  IMPLEMENTATION APPROACH 
1.  Step 1 : Core feature registry and gating components
2.  Step 2 : Credit consumption and quota enforcement  
3.  Step 3 : UX improvements (tooltips, upgrade prompts)
4.  Step 4 : Usage tracking and analytics
5.  Step 5 : Enterprise features and sales integration

##  SUCCESS CRITERIA 
- Users see clear upgrade paths when features are locked
- 15%+ conversion rate on feature upgrade prompts
- Reduced support tickets about feature access confusion
- Smooth user experience with helpful guidance throughout

##  DELIVERABLES 
- Complete feature registry with pricing
- All gating and UX components
- Usage tracking system
- Integration across the entire application
- Comprehensive testing and optimization

 Implement a world-class feature gating system that maximizes revenue through strategic upsells while providing exceptional user experience.  🚀