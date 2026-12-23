// Azure staging (https://test.vendora.live). The deploy workflow replaces the
// Stripe placeholder with the publishable key of the staging sandbox.
export const environment = {
    production: true,
    baseUrl: 'https://api.test.vendora.live/api',
    serverUrl: 'https://api.test.vendora.live',
    stripePublicKey: 'STAGING_STRIPE_PUBLISHABLE_KEY'
};
