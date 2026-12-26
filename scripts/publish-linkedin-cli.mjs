// CLI only. Server handlers import publish-linkedin.mjs directly.
import { LinkedInRunError, runLinkedIn } from './publish-linkedin.mjs';

try {
  const report = await runLinkedIn(process.env, { checkOnly: process.env.LINKEDIN_DRY_RUN === 'true' });
  console.log(JSON.stringify(report));
} catch (error) {
  if (error instanceof LinkedInRunError) console.error(error.message, JSON.stringify(error.report));
  else console.error('LinkedIn publishing check failed.');
  process.exitCode = 1;
}
