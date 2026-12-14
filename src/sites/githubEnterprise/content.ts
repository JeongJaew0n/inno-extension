import { createSiteRuntime } from '../../platform/runtime/createSiteRuntime';
import { createCommitShaCopyRuntime } from './features/commitShaCopy/runtime';
import { createPullRequestTitleCopyRuntime } from './features/pullRequestTitleCopy/runtime';
import { createTokenPermissionPresetRuntime } from './features/tokenPermissionPreset/runtime';

const runtime = createSiteRuntime({
  siteId: 'githubEnterprise',
  features: [
    createPullRequestTitleCopyRuntime(),
    createCommitShaCopyRuntime(),
    createTokenPermissionPresetRuntime(),
  ],
  debounceMs: 180,
});

void runtime.start();
