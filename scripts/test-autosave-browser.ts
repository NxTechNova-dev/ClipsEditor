/**
 * Autosave Hook Test Suite
 * 
 * This file tests the autosave functionality from the browser console.
 * Copy and paste into browser DevTools console on any generation wizard page.
 */

// ============================================
// BROWSER CONSOLE TEST SCRIPT
// ============================================

const AutosaveTests = {
    log: (msg: string) => console.log(`%c[AUTOSAVE TEST] ${msg}`, 'color: #8b5cf6'),
    pass: (msg: string) => console.log(`%c✅ ${msg}`, 'color: #22c55e'),
    fail: (msg: string) => console.log(`%c❌ ${msg}`, 'color: #ef4444'),

    async testDraftCreation() {
        this.log('Testing draft creation...');

        try {
            const res = await fetch('/api/generation/draft', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'UGC_AD',
                    title: 'Browser Test Draft',
                    productInfo: { name: 'Test Product' }
                })
            });

            if (res.ok) {
                const data = await res.json();
                this.pass(`Draft created: ${data.id}`);
                return data.id;
            } else {
                this.fail('Failed to create draft');
                return null;
            }
        } catch (e) {
            this.fail(`Error: ${e}`);
            return null;
        }
    },

    async testDraftUpdate(draftId: string) {
        this.log('Testing draft update...');

        try {
            const res = await fetch('/api/generation/draft', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: draftId,
                    title: 'Updated Browser Test',
                    productInfo: { name: 'Updated Product', benefits: ['Benefit 1'] }
                })
            });

            if (res.ok) {
                this.pass('Draft updated successfully');
                return true;
            } else {
                this.fail('Failed to update draft');
                return false;
            }
        } catch (e) {
            this.fail(`Error: ${e}`);
            return false;
        }
    },

    async testDraftFetch() {
        this.log('Testing draft fetch...');

        try {
            const res = await fetch('/api/generation/drafts');

            if (res.ok) {
                const drafts = await res.json();
                this.pass(`Fetched ${drafts.length} drafts`);
                return drafts;
            } else {
                this.fail('Failed to fetch drafts');
                return [];
            }
        } catch (e) {
            this.fail(`Error: ${e}`);
            return [];
        }
    },

    async testDraftDelete(draftId: string) {
        this.log('Testing draft deletion...');

        try {
            const res = await fetch(`/api/generation/draft/${draftId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                this.pass('Draft deleted successfully');
                return true;
            } else {
                this.fail('Failed to delete draft');
                return false;
            }
        } catch (e) {
            this.fail(`Error: ${e}`);
            return false;
        }
    },

    async runAll() {
        console.log('%c========================================', 'color: #8b5cf6; font-weight: bold');
        console.log('%c  AUTOSAVE HOOK TEST SUITE', 'color: #8b5cf6; font-weight: bold');
        console.log('%c========================================\n', 'color: #8b5cf6; font-weight: bold');

        // Test 1: Create draft
        const draftId = await this.testDraftCreation();
        if (!draftId) {
            this.fail('Cannot continue - draft creation failed');
            return;
        }

        // Wait a bit
        await new Promise(r => setTimeout(r, 500));

        // Test 2: Update draft
        await this.testDraftUpdate(draftId);

        // Test 3: Fetch drafts
        await this.testDraftFetch();

        // Test 4: Delete draft
        await this.testDraftDelete(draftId);

        console.log('\n%c========================================', 'color: #8b5cf6; font-weight: bold');
        console.log('%c  TESTS COMPLETE', 'color: #8b5cf6; font-weight: bold');
        console.log('%c========================================', 'color: #8b5cf6; font-weight: bold');
    }
};

// Run tests
// AutosaveTests.runAll();

export default AutosaveTests;
