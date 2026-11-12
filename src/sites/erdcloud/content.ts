import { createSiteRuntime } from '../../platform/runtime/createSiteRuntime';
import { createAdBlockWarningHideRuntime } from './features/adBlockWarningHide/runtime';

const runtime = createSiteRuntime({
  siteId: 'erdcloud',
  features: [createAdBlockWarningHideRuntime()],
  debounceMs: 180,
});

void runtime.start();
